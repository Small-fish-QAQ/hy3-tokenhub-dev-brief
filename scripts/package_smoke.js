#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const repositoryRoot = path.resolve(__dirname, '..');
const temporaryPrefix = 'hy3-package-smoke-';
const excludedVideos = Object.freeze([
  'docs/assets/hy3-spec-to-diff-demo.mp4',
  'docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4'
]);
const requiredFiles = Object.freeze([
  'package.json',
  'hy3_showcase.js',
  'scripts/review_staged_web.js',
  'lib/diff_review.js',
  'lib/evidence.js',
  'lib/evidence_manifest.js',
  'lib/evaluation.js',
  'lib/offline_provider.js',
  'lib/preflight.js',
  'lib/render.js',
  'lib/review_contract.js',
  'lib/review_engine.js',
  'lib/server.js',
  'lib/staged_web.js',
  'lib/tokenhub.js',
  'scripts/browser_smoke.js',
  'scripts/check_docs.js',
  'scripts/eval_offline.js',
  'scripts/lint.js',
  'scripts/package_smoke.js',
  'scripts/review_staged.js',
  'scripts/verify_evidence.js',
  'scripts/verify_web.js',
  'samples/change.diff',
  'samples/issue.md',
  'samples/offline/ambiguous/change.diff',
  'samples/offline/ambiguous/spec.md',
  'samples/offline/compliant/change.diff',
  'samples/offline/compliant/spec.md',
  'samples/offline/missing-behavior/change.diff',
  'samples/offline/missing-behavior/spec.md',
  'samples/offline/missing-tests/change.diff',
  'samples/offline/missing-tests/spec.md',
  'samples/offline/prompt-injection/change.diff',
  'samples/offline/prompt-injection/spec.md',
  'samples/offline/security/change.diff',
  'samples/offline/security/spec.md',
  'test/browser.test.js',
  'web/app.js',
  'web/index.html',
  'web/styles.css'
]);
const expectedHelpText = Object.freeze([
  'hy3-review-staged --spec <path>',
  'Diff source is fixed'
]);

function main() {
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), temporaryPrefix));
  try {
    const packResult = createPackage(temporaryDirectory);
    const packedFiles = new Set(packResult.files.map((entry) => normalizePackagePath(entry.path)));

    requirePackedFiles(packedFiles);
    rejectPackedVideos(packedFiles);
    rejectForbiddenFiles(packedFiles);

    const archivePath = resolveOwnedArchive(temporaryDirectory, packResult.filename);
    const extractDirectory = path.join(temporaryDirectory, 'extracted');
    fs.mkdirSync(extractDirectory);
    const archivedFiles = inspectArchivePaths(archivePath);
    requirePackedFiles(archivedFiles);
    rejectPackedVideos(archivedFiles);
    rejectForbiddenFiles(archivedFiles);
    runCommand('tar', ['-xzf', archivePath, '-C', extractDirectory], {
      cwd: temporaryDirectory,
      label: 'tar extraction'
    });

    const packageRoot = path.join(extractDirectory, 'package');
    rejectExtractedLinks(packageRoot);
    const packedPackage = readJson(path.join(packageRoot, 'package.json'), 'packed package.json');
    const bins = normalizeBins(packedPackage);
    const selectedBin = bins['hy3-review-staged'];
    if (!selectedBin) throw new Error('Packed package.json omitted the hy3-review-staged bin target.');
    const binPath = resolveContainedFile(packageRoot, selectedBin, 'packed bin target');

    const help = runCommand(process.execPath, [binPath, '--help'], {
      cwd: packageRoot,
      label: 'packed CLI help'
    });
    for (const expected of expectedHelpText) {
      if (!help.stdout.includes(expected)) {
        throw new Error(`Packed CLI help omitted expected text: ${JSON.stringify(expected)}.`);
      }
    }

    const archiveBytes = fs.statSync(archivePath).size;
    process.stdout.write(
      `Package smoke passed: ${packedPackage.name}@${packedPackage.version}; ` +
      `${packedFiles.size} files; ${archiveBytes} archive bytes; extracted CLI help verified; ` +
      'repository-only MP4 evidence excluded.\n'
    );
  } finally {
    removeOwnedTemporaryDirectory(temporaryDirectory);
  }
}

function createPackage(temporaryDirectory) {
  const npmExecPath = process.env.npm_execpath;
  const command = npmExecPath ? process.execPath : (process.platform === 'win32' ? 'npm.cmd' : 'npm');
  const args = npmExecPath
    ? [npmExecPath, 'pack', '.', '--json', '--ignore-scripts', '--pack-destination', temporaryDirectory]
    : ['pack', '.', '--json', '--ignore-scripts', '--pack-destination', temporaryDirectory];
  const result = runCommand(command, args, {
    cwd: repositoryRoot,
    label: 'npm pack',
    env: {
      ...process.env,
      npm_config_audit: 'false',
      npm_config_cache: path.join(temporaryDirectory, 'npm-cache'),
      npm_config_fund: 'false',
      npm_config_offline: 'true',
      npm_config_progress: 'false',
      npm_config_update_notifier: 'false'
    }
  });

  let output;
  try {
    output = JSON.parse(result.stdout);
  } catch (error) {
    throw new Error(`npm pack did not return valid JSON: ${error.message}`);
  }
  if (!Array.isArray(output) || output.length !== 1) {
    throw new Error(`npm pack must return exactly one package result; received ${JSON.stringify(output)}.`);
  }
  const packResult = output[0];
  if (!packResult || typeof packResult.filename !== 'string' || !Array.isArray(packResult.files)) {
    throw new Error('npm pack JSON omitted the filename or packed-file inventory.');
  }
  return packResult;
}

function requirePackedFiles(packedFiles) {
  for (const requiredFile of requiredFiles) {
    if (!packedFiles.has(requiredFile)) {
      throw new Error(`Packed package omitted required CLI/runtime file: ${requiredFile}.`);
    }
  }
}

function rejectPackedVideos(packedFiles) {
  for (const excludedVideo of excludedVideos) {
    if (packedFiles.has(excludedVideo)) {
      throw new Error(`Packed package unexpectedly contains repository-only video evidence: ${excludedVideo}.`);
    }
  }
}

function rejectForbiddenFiles(packedFiles) {
  for (const packedFile of packedFiles) {
    const normalized = normalizePackagePath(packedFile);
    const topLevel = normalized.split('/')[0];
    const forbidden =
      normalized === '.env' ||
      (normalized.startsWith('.env.') && normalized !== '.env.example') ||
      ['.agents', '.cache', '.claude', '.codex', '.npm-cache', 'coverage', 'node_modules', 'reports']
        .includes(topLevel) ||
      topLevel.startsWith('.task-') ||
      isGeneratedArchivePath(normalized);
    if (forbidden) {
      throw new Error(`Packed package contains a forbidden local/generated file: ${normalized}.`);
    }
  }
}

function isGeneratedArchivePath(value) {
  return /\.(?:tar\.gz|zip|tgz|tar|7z|rar)$/i.test(normalizePackagePath(value));
}

function inspectArchivePaths(archivePath) {
  const listing = runCommand('tar', ['-tzf', archivePath], {
    cwd: path.dirname(archivePath),
    label: 'tar inventory'
  });
  const verboseListing = runCommand('tar', ['-tvzf', archivePath], {
    cwd: path.dirname(archivePath),
    label: 'tar link inventory'
  });
  for (const line of verboseListing.stdout.split(/\r?\n/).filter(Boolean)) {
    if (/^[lh]/.test(line)) {
      throw new Error('Packed archive contains a symbolic or hard link and will not be extracted.');
    }
  }

  const entries = listing.stdout.split(/\r?\n/).filter(Boolean);
  if (entries.length === 0) throw new Error('Packed archive is empty.');
  const archivedFiles = new Set();

  for (const entry of entries) {
    if (entry.includes('\\') || entry.includes('\0')) {
      throw new Error(`Packed archive contains an unsafe path: ${JSON.stringify(entry)}.`);
    }
    const withoutTrailingSlash = entry.replace(/\/+$/, '');
    const segments = withoutTrailingSlash.split('/');
    if (
      !withoutTrailingSlash ||
      path.posix.isAbsolute(withoutTrailingSlash) ||
      segments.some((segment) => segment === '..' || segment === '') ||
      (segments[0] !== 'package') ||
      (/^[A-Za-z]:/.test(withoutTrailingSlash))
    ) {
      throw new Error(`Packed archive contains an unsafe path: ${JSON.stringify(entry)}.`);
    }
    if (segments.length > 1 && !entry.endsWith('/')) {
      archivedFiles.add(segments.slice(1).join('/'));
    }
  }
  return archivedFiles;
}

function normalizeBins(packedPackage) {
  let bins = packedPackage.bin;
  if (typeof bins === 'string') {
    const defaultName = String(packedPackage.name || '').replace(/^@[^/]+\//, '');
    bins = { [defaultName]: bins };
  }
  if (!bins || typeof bins !== 'object' || Array.isArray(bins) || Object.keys(bins).length === 0) {
    throw new Error('Packed package.json must declare at least one bin target.');
  }

  const normalized = {};
  for (const [name, target] of Object.entries(bins)) {
    if (typeof name !== 'string' || !name || typeof target !== 'string' || !target) {
      throw new Error('Packed package.json contains an invalid bin declaration.');
    }
    const normalizedTarget = normalizePackagePath(target);
    if (
      path.posix.isAbsolute(normalizedTarget) ||
      /^[A-Za-z]:/.test(normalizedTarget) ||
      normalizedTarget.split('/').some((segment) => segment === '..' || segment === '.' || segment === '')
    ) {
      throw new Error(`Packed package.json contains an unsafe bin target: ${JSON.stringify(target)}.`);
    }
    normalized[name] = normalizedTarget;
  }
  return normalized;
}

function resolveOwnedArchive(temporaryDirectory, filename) {
  if (path.basename(filename) !== filename) {
    throw new Error(`npm pack returned an unsafe archive filename: ${JSON.stringify(filename)}.`);
  }
  const archivePath = path.resolve(temporaryDirectory, filename);
  if (path.dirname(archivePath) !== path.resolve(temporaryDirectory)) {
    throw new Error(`npm pack returned an archive outside the owned temporary directory: ${filename}.`);
  }
  const stats = fs.statSync(archivePath);
  if (!stats.isFile()) throw new Error(`npm pack output is not a regular file: ${filename}.`);
  return archivePath;
}

function resolveContainedFile(packageRoot, relativePath, label) {
  const rootRealPath = fs.realpathSync(packageRoot);
  const candidate = path.resolve(packageRoot, ...relativePath.split('/'));
  const candidateRealPath = fs.realpathSync(candidate);
  const relative = path.relative(rootRealPath, candidateRealPath);
  if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    throw new Error(`${label} resolves outside the extracted package.`);
  }
  if (!fs.statSync(candidateRealPath).isFile()) throw new Error(`${label} is not a regular file.`);
  return candidateRealPath;
}

function rejectExtractedLinks(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    const stats = fs.lstatSync(target);
    if (stats.isSymbolicLink()) {
      throw new Error(`Packed archive contains an unsupported symbolic link: ${entry.name}.`);
    }
    if (stats.isDirectory()) rejectExtractedLinks(target);
  }
}

function normalizePackagePath(value) {
  return String(value).replace(/\\/g, '/').replace(/^\.\//, '');
}

function readJson(filename, label) {
  try {
    return JSON.parse(fs.readFileSync(filename, 'utf8'));
  } catch (error) {
    throw new Error(`Unable to parse ${label}: ${error.message}`);
  }
}

function runCommand(command, args, options) {
  const result = spawnSync(command, args, {
    cwd: options.cwd,
    encoding: 'utf8',
    env: options.env || process.env,
    maxBuffer: 10 * 1024 * 1024,
    windowsHide: true
  });
  if (result.error) throw new Error(`${options.label} failed to start: ${result.error.message}`);
  if (result.status !== 0) {
    const detail = String(result.stderr || result.stdout || '').trim();
    throw new Error(`${options.label} exited with status ${result.status}${detail ? `: ${detail}` : '.'}`);
  }
  return {
    stdout: String(result.stdout || ''),
    stderr: String(result.stderr || '')
  };
}

function removeOwnedTemporaryDirectory(directory) {
  const resolvedDirectory = path.resolve(directory);
  const resolvedTemporaryRoot = path.resolve(os.tmpdir());
  if (
    path.dirname(resolvedDirectory) !== resolvedTemporaryRoot ||
    !path.basename(resolvedDirectory).startsWith(temporaryPrefix)
  ) {
    throw new Error(`Refusing to remove unexpected temporary path: ${resolvedDirectory}`);
  }
  fs.rmSync(resolvedDirectory, {
    recursive: true,
    force: true,
    maxRetries: 20,
    retryDelay: 100
  });
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    process.stderr.write(`${error.stack || error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = {
  isGeneratedArchivePath,
  rejectForbiddenFiles
};
