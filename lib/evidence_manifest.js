'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');

const SCHEMA_VERSION = '1.0.0';
const GIT_ATTRIBUTES_PATH = '.gitattributes';
const EVIDENCE_MANIFEST_PATH = 'docs/evidence/evidence-manifest.json';
const MEDIA_MANIFEST_PATH = 'docs/evidence/media-integrity.json';
const EXPECTED_REPOSITORY_URL =
  'https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer';
const STATUS_VOCABULARY = Object.freeze([
  'live_verified',
  'offline_verified',
  'documented_not_executed',
  'configuration_only',
  'not_applicable',
  'unknown'
]);
const CLASSIFICATION_VOCABULARY = Object.freeze([
  'primary',
  'secondary',
  'historical'
]);
const VERIFIED_STATUSES = Object.freeze([
  'live_verified',
  'offline_verified'
]);
const VERIFICATION_SCOPE = 'repository_checkout';
const SEPARATE_RUN_RELATIONSHIP = 'separate_run';
const STRUCTURED_OUTPUT_FORMAT_VERSION = '1.0';
const EXPECTED_MEDIA_INSPECTION = Object.freeze({
  path_format: 'repository-relative POSIX paths with realpath containment',
  image_dimensions: 'PNG IHDR parsed with the Node.js standard library',
  video_duration: 'ISO Base Media File Format mvhd timescale and duration parsed with the Node.js standard library',
  textual_privacy_scan: 'JSON and Markdown text only; no OCR, pixel inspection, or video-frame inspection',
  binary_privacy_review: 'manual visual privacy review and separate metadata review required and not recorded as completed',
  optional_external_inspector: 'not required'
});
const PRODUCTION_MEDIA_PATHS = Object.freeze([
  'docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4',
  'docs/assets/browser/review-console-1366x768.png',
  'docs/assets/browser/review-console-1440x900.png',
  'docs/assets/browser/review-console-1920x1080.png',
  'docs/assets/codex-workflow-generate.png',
  'docs/assets/codex-workflow-review.png',
  'docs/assets/hy3-spec-to-diff-demo.mp4',
  'docs/evidence/live-report-2026-07-22.md',
  'docs/evidence/live-report-2026-07-22.json',
  'docs/evidence/live-verification-2026-07-22.md',
  'docs/examples/sample-pr-readiness-report.md'
]);
const REDUCED_PACKAGE_MEDIA_PATHS = Object.freeze([
  'docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4',
  'docs/assets/hy3-spec-to-diff-demo.mp4'
]);
const REQUIRED_BINARY_EXTENSIONS = Object.freeze([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'mp4',
  'pdf'
]);
const EVIDENCE_CRITICAL_TRACKED_PATHS = Object.freeze([
  GIT_ATTRIBUTES_PATH,
  '.npmignore',
  'package.json',
  'README.md',
  'docs/DEMO.md',
  'docs/RELEASE_READINESS.md',
  EVIDENCE_MANIFEST_PATH,
  MEDIA_MANIFEST_PATH,
  'docs/evidence/live-report-2026-07-22.md',
  'docs/evidence/live-report-2026-07-22.json',
  'docs/evidence/live-verification-2026-07-22.md',
  'docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4',
  '.github/workflows/ci.yml',
  'lib/evidence_manifest.js',
  'scripts/package_smoke.js',
  'scripts/verify_evidence.js',
  'test/evidence_manifest.test.js'
]);
const REQUIRED_CI_COMMANDS = Object.freeze([
  'npm ci',
  'npm run lint',
  'npm run docs:check',
  'npm run build:browser',
  'npm run evidence:verify',
  'npm pack --dry-run',
  'npm run package:smoke',
  'npm test',
  'npm run eval:offline'
]);
const PATH_KEYS = new Set([
  'path',
  'paths',
  'entry_points',
  'tracked_paths',
  'workflow_path',
  'script_path',
  'media_manifest_path',
  'markdown_path',
  'json_path',
  'record_path'
]);
const SECRET_PATTERNS = Object.freeze([
  { name: 'secret-like sk value', pattern: /\bsk-[A-Za-z0-9_-]{8,}\b/i },
  { name: 'Bearer credential value', pattern: /\bBearer\s+[A-Za-z0-9._~+/-]{12,}/i },
  {
    name: 'assigned API credential value',
    pattern: /\b(?:tokenhub[ _-]?api[ _-]?key|api[ _-]?key|apikey)\b["']?\s*[:=]\s*(?!(?:\[redacted\]|<[^>]+>|your_))[^\s,;&]{8,}/i
  }
]);
const PRIVATE_PATH_PATTERNS = Object.freeze([
  {
    name: 'Windows user-local path',
    pattern: /\b[A-Za-z]:[\\/](?:Users|Documents and Settings)[\\/][^\s"'`]*/i
  },
  {
    name: 'POSIX user-local path',
    pattern: /(?:^|[\s"'`])\/(?:Users|home|root)\/[^\s"'`]*/i
  }
]);

function diagnostic(file, field, message, severity = 'error') {
  return { file, field, message, severity };
}

function isPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validateEvidenceManifest(manifest, options = {}) {
  const file = options.file || EVIDENCE_MANIFEST_PATH;
  const requireProductionInventory = options.requireProductionInventory !== false;
  const errors = [];

  if (!isPlainObject(manifest)) {
    return [diagnostic(file, '$', 'must be a JSON object')];
  }
  requireValue(manifest.schema_version, 'string', file, '$.schema_version', errors);
  if (manifest.schema_version !== SCHEMA_VERSION) {
    errors.push(diagnostic(
      file,
      '$.schema_version',
      `unsupported schema version ${JSON.stringify(manifest.schema_version)}; expected ${SCHEMA_VERSION}`
    ));
  }

  if (!Array.isArray(manifest.status_vocabulary)) {
    errors.push(diagnostic(file, '$.status_vocabulary', 'must be an array'));
  } else if (!sameStringSet(manifest.status_vocabulary, STATUS_VOCABULARY)) {
    errors.push(diagnostic(
      file,
      '$.status_vocabulary',
      `must contain exactly: ${STATUS_VOCABULARY.join(', ')}`
    ));
  }

  validateRepository(manifest.repository, file, errors, requireProductionInventory);
  validateProduct(manifest.product, file, errors, requireProductionInventory);
  validateEvidenceRecords(manifest.evidence, file, errors);
  validateVerification(manifest.verification, file, errors);

  validateNonEmptyStringArray(
    manifest.tracked_paths,
    file,
    '$.tracked_paths',
    errors,
    'must contain repository-relative paths'
  );
  validateNonEmptyStringArray(
    manifest.limitations,
    file,
    '$.limitations',
    errors,
    'must contain at least one honest limitation'
  );
  if (requireProductionInventory && Array.isArray(manifest.tracked_paths)) {
    for (const requiredPath of EVIDENCE_CRITICAL_TRACKED_PATHS) {
      if (!manifest.tracked_paths.includes(requiredPath)) {
        errors.push(diagnostic(
          file,
          '$.tracked_paths',
          `must include evidence-critical repository file ${JSON.stringify(requiredPath)}`
        ));
      }
    }
  }

  validateStatusesRecursively(manifest, file, '$', errors);
  validateExecutionSemanticsRecursively(manifest, file, '$', errors);
  validatePathsRecursively(manifest, file, '$', errors);
  validateTextSafety(manifest, file, errors);
  return errors;
}

function validateRepository(repository, file, errors, requireProductionInventory) {
  if (!isPlainObject(repository)) {
    errors.push(diagnostic(file, '$.repository', 'must be an object'));
    return;
  }
  for (const key of ['name', 'url', 'package_version', 'node_support']) {
    requireValue(repository[key], 'string', file, `$.repository.${key}`, errors);
  }
  if (requireProductionInventory && repository.url !== EXPECTED_REPOSITORY_URL) {
    errors.push(diagnostic(
      file,
      '$.repository.url',
      `must equal ${EXPECTED_REPOSITORY_URL}`
    ));
  }
}

function validateProduct(product, file, errors, requireProductionInventory) {
  if (!isPlainObject(product)) {
    errors.push(diagnostic(file, '$.product', 'must be an object'));
    return;
  }
  validateUniqueRecords(product.forms, '$.product.forms', file, errors);
  validateUniqueRecords(product.modes, '$.product.modes', file, errors, {
    requireExecuted: true
  });
  validateUniqueRecords(product.capabilities, '$.product.capabilities', file, errors);

  if (!Array.isArray(product.endpoints) || product.endpoints.length === 0) {
    errors.push(diagnostic(file, '$.product.endpoints', 'must contain at least one endpoint record'));
  } else {
    product.endpoints.forEach((endpoint, index) => {
      const field = `$.product.endpoints[${index}]`;
      if (!isPlainObject(endpoint)) {
        errors.push(diagnostic(file, field, 'must be an object'));
        return;
      }
      for (const key of ['provider', 'region', 'base_url', 'status']) {
        requireValue(endpoint[key], 'string', file, `${field}.${key}`, errors);
      }
      if (!Object.prototype.hasOwnProperty.call(endpoint, 'executed')) {
        errors.push(diagnostic(file, `${field}.executed`, 'endpoint execution state must be a Boolean'));
      }
      validateSanitizedUrl(endpoint.base_url, file, `${field}.base_url`, errors);
    });
  }

  if (requireProductionInventory) {
    requireRecordIds(product.forms, ['cli', 'web_ui'], file, '$.product.forms', errors);
    requireRecordIds(product.modes, ['live', 'offline_fake'], file, '$.product.modes', errors);
    const offlineMode = Array.isArray(product.modes)
      ? product.modes.find((item) => item?.id === 'offline_fake')
      : undefined;
    if (offlineMode?.status !== 'offline_verified') {
      errors.push(diagnostic(
        file,
        '$.product.modes[offline_fake].status',
        'Offline / Fake must be explicitly labelled offline_verified'
      ));
    }
  }
}

function validateUniqueRecords(records, field, file, errors, options = {}) {
  if (!Array.isArray(records) || records.length === 0) {
    errors.push(diagnostic(file, field, 'must contain at least one record'));
    return;
  }
  const ids = new Set();
  records.forEach((record, index) => {
    const itemField = `${field}[${index}]`;
    if (!isPlainObject(record)) {
      errors.push(diagnostic(file, itemField, 'must be an object'));
      return;
    }
    requireValue(record.id, 'string', file, `${itemField}.id`, errors);
    requireValue(record.status, 'string', file, `${itemField}.status`, errors);
    if (typeof record.id === 'string' && record.id) {
      if (ids.has(record.id)) {
        errors.push(diagnostic(file, `${itemField}.id`, `duplicate id ${JSON.stringify(record.id)}`));
      }
      ids.add(record.id);
    }
    if (
      options.requireExecuted === true &&
      !Object.prototype.hasOwnProperty.call(record, 'executed')
    ) {
      errors.push(diagnostic(file, `${itemField}.executed`, 'mode execution state must be a Boolean'));
    }
  });
}

function validateExecutionSemantics(record, field, file, errors) {
  if (!Object.prototype.hasOwnProperty.call(record, 'executed')) return;
  if (typeof record.executed !== 'boolean') {
    errors.push(diagnostic(file, `${field}.executed`, 'execution state must be a Boolean'));
    return;
  }
  if (typeof record.status !== 'string') {
    errors.push(diagnostic(
      file,
      `${field}.status`,
      'a record with executed must expose an evidence status'
    ));
    return;
  }
  if (VERIFIED_STATUSES.includes(record.status) && record.executed !== true) {
    errors.push(diagnostic(
      file,
      `${field}.status`,
      `${record.status} requires executed: true`
    ));
  }
  if (record.status === 'documented_not_executed' && record.executed !== false) {
    errors.push(diagnostic(
      file,
      `${field}.status`,
      'documented_not_executed requires executed: false'
    ));
  }
}

function validateExecutionSemanticsRecursively(value, file, field, errors) {
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      validateExecutionSemanticsRecursively(item, file, `${field}[${index}]`, errors)
    );
    return;
  }
  if (!isPlainObject(value)) return;
  validateExecutionSemantics(value, field, file, errors);
  for (const [key, child] of Object.entries(value)) {
    validateExecutionSemanticsRecursively(child, file, `${field}.${key}`, errors);
  }
}

function requireRecordIds(records, ids, file, field, errors) {
  const observed = new Set(Array.isArray(records) ? records.map((record) => record?.id) : []);
  for (const id of ids) {
    if (!observed.has(id)) {
      errors.push(diagnostic(file, field, `missing required record id ${JSON.stringify(id)}`));
    }
  }
}

function validateEvidenceRecords(evidence, file, errors) {
  if (!isPlainObject(evidence)) {
    errors.push(diagnostic(file, '$.evidence', 'must be an object'));
    return;
  }
  for (const key of [
    'primary_demo',
    'live_report',
    'structured_output_sample',
    'tests',
    'offline_evaluation',
    'ci',
    'security',
    'remote_link_check'
  ]) {
    if (!isPlainObject(evidence[key])) {
      errors.push(diagnostic(file, `$.evidence.${key}`, 'must be an object'));
    }
  }

  const demo = evidence.primary_demo;
  if (isPlainObject(demo)) {
    for (const key of ['status', 'path', 'classification', 'relationship_to_live_report']) {
      requireValue(demo[key], 'string', file, `$.evidence.primary_demo.${key}`, errors);
    }
    if (demo.status !== 'live_verified') {
      errors.push(diagnostic(
        file,
        '$.evidence.primary_demo.status',
        'the current primary demo must remain live_verified'
      ));
    }
    if (demo.classification !== 'primary') {
      errors.push(diagnostic(
        file,
        '$.evidence.primary_demo.classification',
        'the primary demo must be classified as "primary"'
      ));
    }
    if (demo.relationship_to_live_report !== SEPARATE_RUN_RELATIONSHIP) {
      errors.push(diagnostic(
        file,
        '$.evidence.primary_demo.relationship_to_live_report',
        `must equal ${JSON.stringify(SEPARATE_RUN_RELATIONSHIP)}`
      ));
    }
    if (!Number.isFinite(demo.duration_seconds) || demo.duration_seconds <= 0) {
      errors.push(diagnostic(
        file,
        '$.evidence.primary_demo.duration_seconds',
        'must be a positive number'
      ));
    } else if (demo.duration_seconds > 60) {
      errors.push(diagnostic(
        file,
        '$.evidence.primary_demo.duration_seconds',
        'must not exceed the Issue #2 limit of 60 seconds'
      ));
    }
  }

  const liveReport = evidence.live_report;
  if (isPlainObject(liveReport)) {
    for (const key of [
      'status',
      'markdown_path',
      'json_path',
      'record_path',
      'generated_at',
      'tool_version',
      'mode',
      'model',
      'provider_host',
      'schema_validation',
      'evidence_validation',
      'relationship_to_primary_demo'
    ]) {
      requireValue(liveReport[key], 'string', file, `$.evidence.live_report.${key}`, errors);
    }
    if (liveReport.status !== 'live_verified') {
      errors.push(diagnostic(
        file,
        '$.evidence.live_report.status',
        'the retained Live report must remain live_verified'
      ));
    }
    if (!isCanonicalIsoTimestamp(liveReport.generated_at)) {
      errors.push(diagnostic(
        file,
        '$.evidence.live_report.generated_at',
        'must be a canonical UTC ISO-8601 timestamp with millisecond precision'
      ));
    }
    validateProviderHost(
      liveReport.provider_host,
      file,
      '$.evidence.live_report.provider_host',
      errors
    );
    for (const field of ['schema_validation', 'evidence_validation']) {
      if (liveReport[field] !== 'passed') {
        errors.push(diagnostic(
          file,
          `$.evidence.live_report.${field}`,
          'a live_verified report must record "passed"'
        ));
      }
    }
    if (liveReport.relationship_to_primary_demo !== SEPARATE_RUN_RELATIONSHIP) {
      errors.push(diagnostic(
        file,
        '$.evidence.live_report.relationship_to_primary_demo',
        `must equal ${JSON.stringify(SEPARATE_RUN_RELATIONSHIP)}`
      ));
    }
    validateLiveReportInputs(liveReport.inputs, file, errors);
    if (
      isPlainObject(demo) &&
      demo.relationship_to_live_report !== liveReport.relationship_to_primary_demo
    ) {
      errors.push(diagnostic(
        file,
        '$.evidence.live_report.relationship_to_primary_demo',
        'must match $.evidence.primary_demo.relationship_to_live_report'
      ));
    }
  }

  const structuredOutput = evidence.structured_output_sample;
  if (isPlainObject(structuredOutput)) {
    for (const key of ['status', 'path', 'format_version']) {
      requireValue(
        structuredOutput[key],
        'string',
        file,
        `$.evidence.structured_output_sample.${key}`,
        errors
      );
    }
    if (structuredOutput.status !== 'live_verified') {
      errors.push(diagnostic(
        file,
        '$.evidence.structured_output_sample.status',
        'the retained structured Live output must remain live_verified'
      ));
    }
    if (!/^\d+\.\d+$/.test(String(structuredOutput.format_version || ''))) {
      errors.push(diagnostic(
        file,
        '$.evidence.structured_output_sample.format_version',
        'must be a major.minor format version'
      ));
    }
    if (isPlainObject(liveReport) && structuredOutput.status !== liveReport.status) {
      errors.push(diagnostic(
        file,
        '$.evidence.structured_output_sample.status',
        'must match $.evidence.live_report.status'
      ));
    }
  }

  const tests = evidence.tests;
  if (isPlainObject(tests)) {
    validateMatchingPositiveCounts(
      tests.tests_passed,
      tests.tests_total,
      file,
      '$.evidence.tests',
      errors,
      'tests_passed',
      'tests_total'
    );
    if (tests.network_required !== false) {
      errors.push(diagnostic(
        file,
        '$.evidence.tests.network_required',
        'deterministic tests must not require network access'
      ));
    }
  }

  const evaluation = evidence.offline_evaluation;
  if (isPlainObject(evaluation)) {
    validateMatchingPositiveCounts(
      evaluation.checks_passed,
      evaluation.checks_total,
      file,
      '$.evidence.offline_evaluation',
      errors,
      'checks_passed',
      'checks_total'
    );
    if (!Number.isInteger(evaluation.corpus_cases) || evaluation.corpus_cases < 1) {
      errors.push(diagnostic(
        file,
        '$.evidence.offline_evaluation.corpus_cases',
        'must be a positive integer'
      ));
    }
    if (evaluation.network_required !== false) {
      errors.push(diagnostic(
        file,
        '$.evidence.offline_evaluation.network_required',
        'offline evaluation must not require network access'
      ));
    }
  }

  const ci = evidence.ci;
  if (isPlainObject(ci)) {
    requireValue(ci.workflow_path, 'string', file, '$.evidence.ci.workflow_path', errors);
    requireValue(ci.package_smoke, 'string', file, '$.evidence.ci.package_smoke', errors);
    if (!Array.isArray(ci.operating_systems) || ci.operating_systems.length === 0) {
      errors.push(diagnostic(file, '$.evidence.ci.operating_systems', 'must be a non-empty array'));
    }
    if (!Array.isArray(ci.node_versions) || ci.node_versions.length === 0) {
      errors.push(diagnostic(file, '$.evidence.ci.node_versions', 'must be a non-empty array'));
    }
    if (ci.live_calls !== false) {
      errors.push(diagnostic(file, '$.evidence.ci.live_calls', 'deterministic CI must disable Live calls'));
    }
  }
}

function validateMatchingPositiveCounts(
  passed,
  total,
  file,
  field,
  errors,
  passedField = 'passed',
  totalField = 'total'
) {
  if (!Number.isInteger(passed) || passed < 1) {
    errors.push(diagnostic(file, `${field}.${passedField}`, 'passed count must be a positive integer'));
  }
  if (!Number.isInteger(total) || total < 1) {
    errors.push(diagnostic(file, `${field}.${totalField}`, 'total count must be a positive integer'));
  }
  if (Number.isInteger(passed) && Number.isInteger(total) && passed !== total) {
    errors.push(diagnostic(file, field, `recorded result is not fully passing (${passed}/${total})`));
  }
}

function validateVerification(verification, file, errors) {
  if (!isPlainObject(verification)) {
    errors.push(diagnostic(file, '$.verification', 'must be an object'));
    return;
  }
  for (const key of ['status', 'scope', 'command', 'script_path', 'media_manifest_path']) {
    requireValue(verification[key], 'string', file, `$.verification.${key}`, errors);
  }
  if (verification.scope !== VERIFICATION_SCOPE) {
    errors.push(diagnostic(
      file,
      '$.verification.scope',
      `must equal ${JSON.stringify(VERIFICATION_SCOPE)}`
    ));
  }
  if (verification.network_required !== false || verification.credential_required !== false) {
    errors.push(diagnostic(
      file,
      '$.verification',
      'the default verifier must require neither network access nor credentials'
    ));
  }
}

function validateMediaManifest(manifest, options = {}) {
  const file = options.file || MEDIA_MANIFEST_PATH;
  const requireProductionInventory = options.requireProductionInventory !== false;
  const errors = [];
  if (!isPlainObject(manifest)) {
    return [diagnostic(file, '$', 'must be a JSON object')];
  }
  if (manifest.schema_version !== SCHEMA_VERSION) {
    errors.push(diagnostic(
      file,
      '$.schema_version',
      `unsupported schema version ${JSON.stringify(manifest.schema_version)}; expected ${SCHEMA_VERSION}`
    ));
  }
  if (manifest.hash_algorithm !== 'sha256') {
    errors.push(diagnostic(file, '$.hash_algorithm', 'must equal "sha256"'));
  }
  if (!sameStringSet(manifest.classification_vocabulary, CLASSIFICATION_VOCABULARY)) {
    errors.push(diagnostic(
      file,
      '$.classification_vocabulary',
      `must contain exactly: ${CLASSIFICATION_VOCABULARY.join(', ')}`
    ));
  }
  if (!isPlainObject(manifest.integrity_scope)) {
    errors.push(diagnostic(file, '$.integrity_scope', 'must document what hashes prove and do not prove'));
  } else {
    validateNonEmptyStringArray(
      manifest.integrity_scope.proves,
      file,
      '$.integrity_scope.proves',
      errors
    );
    validateNonEmptyStringArray(
      manifest.integrity_scope.does_not_prove,
      file,
      '$.integrity_scope.does_not_prove',
      errors
    );
  }
  if (!isPlainObject(manifest.inspection)) {
    errors.push(diagnostic(file, '$.inspection', 'must describe the implemented media inspection'));
  } else {
    if (!sameStringSet(
      Object.keys(manifest.inspection),
      Object.keys(EXPECTED_MEDIA_INSPECTION)
    )) {
      errors.push(diagnostic(
        file,
        '$.inspection',
        `must contain exactly: ${Object.keys(EXPECTED_MEDIA_INSPECTION).join(', ')}`
      ));
    }
    for (const [key, expected] of Object.entries(EXPECTED_MEDIA_INSPECTION)) {
      if (manifest.inspection[key] !== expected) {
        errors.push(diagnostic(
          file,
          `$.inspection.${key}`,
          `must equal ${JSON.stringify(expected)}`
        ));
      }
    }
  }
  if (!Array.isArray(manifest.assets) || manifest.assets.length === 0) {
    errors.push(diagnostic(file, '$.assets', 'must contain at least one asset'));
    return errors;
  }

  const paths = new Set();
  let primaryCount = 0;
  manifest.assets.forEach((asset, index) => {
    const field = `$.assets[${index}]`;
    if (!isPlainObject(asset)) {
      errors.push(diagnostic(file, field, 'must be an object'));
      return;
    }
    for (const key of [
      'path',
      'associated_flow',
      'evidence_role',
      'status',
      'file_type',
      'sha256',
      'classification'
    ]) {
      requireValue(asset[key], 'string', file, `${field}.${key}`, errors);
    }
    if (paths.has(asset.path)) {
      errors.push(diagnostic(file, `${field}.path`, `duplicate asset path ${JSON.stringify(asset.path)}`));
    }
    paths.add(asset.path);
    const pathError = safeRelativePathError(asset.path);
    if (pathError) errors.push(diagnostic(file, `${field}.path`, pathError));
    if (!Number.isInteger(asset.size_bytes) || asset.size_bytes < 1) {
      errors.push(diagnostic(file, `${field}.size_bytes`, 'must be a positive integer'));
    }
    if (!/^[a-f0-9]{64}$/.test(String(asset.sha256 || ''))) {
      errors.push(diagnostic(file, `${field}.sha256`, 'must be a lowercase SHA-256 hex digest'));
    }
    if (!CLASSIFICATION_VOCABULARY.includes(asset.classification)) {
      errors.push(diagnostic(
        file,
        `${field}.classification`,
        `must be one of: ${CLASSIFICATION_VOCABULARY.join(', ')}`
      ));
    }
    if (asset.classification === 'primary') primaryCount += 1;
    if (!['png', 'mp4', 'markdown', 'json'].includes(asset.file_type)) {
      errors.push(diagnostic(file, `${field}.file_type`, 'must be png, mp4, markdown, or json'));
    }
    if (typeof asset.path === 'string') {
      const expectedFileType = new Map([
        ['.png', 'png'],
        ['.mp4', 'mp4'],
        ['.md', 'markdown'],
        ['.json', 'json']
      ]).get(path.posix.extname(asset.path).toLowerCase());
      if (!expectedFileType) {
        errors.push(diagnostic(
          file,
          `${field}.path`,
          'asset path must end in .png, .mp4, .md, or .json'
        ));
      } else if (asset.file_type !== expectedFileType) {
        errors.push(diagnostic(
          file,
          `${field}.file_type`,
          `must be ${JSON.stringify(expectedFileType)} for ${path.posix.extname(asset.path).toLowerCase()} assets`
        ));
      }
    }
    if (asset.file_type === 'png') {
      if (
        !isPlainObject(asset.dimensions) ||
        !Number.isInteger(asset.dimensions.width) ||
        asset.dimensions.width < 1 ||
        !Number.isInteger(asset.dimensions.height) ||
        asset.dimensions.height < 1
      ) {
        errors.push(diagnostic(file, `${field}.dimensions`, 'PNG dimensions must be positive integers'));
      }
      if (asset.duration_seconds !== null) {
        errors.push(diagnostic(file, `${field}.duration_seconds`, 'PNG duration must be null'));
      }
    } else if (asset.file_type === 'mp4') {
      if (!Number.isFinite(asset.duration_seconds) || asset.duration_seconds <= 0) {
        errors.push(diagnostic(file, `${field}.duration_seconds`, 'MP4 duration must be positive'));
      }
      if (asset.dimensions !== null) {
        errors.push(diagnostic(file, `${field}.dimensions`, 'MP4 dimensions must be null in this inventory'));
      }
    } else if (asset.dimensions !== null || asset.duration_seconds !== null) {
      errors.push(diagnostic(
        file,
        field,
        'non-media report records must use null dimensions and duration'
      ));
    }
  });

  if (primaryCount !== 1) {
    errors.push(diagnostic(file, '$.assets', `must identify exactly one primary asset; found ${primaryCount}`));
  }
  if (requireProductionInventory && !sameStringSet([...paths], PRODUCTION_MEDIA_PATHS)) {
    errors.push(diagnostic(
      file,
      '$.assets',
      `must inventory exactly the ${PRODUCTION_MEDIA_PATHS.length} expected evidence assets`
    ));
  }
  validateStatusesRecursively(manifest, file, '$', errors);
  validateExecutionSemanticsRecursively(manifest, file, '$', errors);
  validateTextSafety(manifest, file, errors);
  return errors;
}

async function verifyEvidence(options = {}) {
  const root = path.resolve(options.root || path.resolve(__dirname, '..'));
  const evidenceManifestPath = options.evidenceManifestPath || EVIDENCE_MANIFEST_PATH;
  const mediaManifestPath = options.mediaManifestPath || MEDIA_MANIFEST_PATH;
  const requireProductionInventory = options.requireProductionInventory !== false;
  const errors = [];
  const warnings = [];

  const evidenceManifest = await readJsonDocument(
    root,
    evidenceManifestPath,
    errors
  );
  const mediaManifest = await readJsonDocument(
    root,
    mediaManifestPath,
    errors
  );
  if (evidenceManifest) {
    errors.push(...validateEvidenceManifest(evidenceManifest, {
      file: evidenceManifestPath,
      requireProductionInventory
    }));
  }
  if (mediaManifest) {
    errors.push(...validateMediaManifest(mediaManifest, {
      file: mediaManifestPath,
      requireProductionInventory
    }));
  }
  if (!evidenceManifest || !mediaManifest || errors.length > 0) {
    return buildResult(errors, warnings, evidenceManifest, mediaManifest);
  }

  verifyManifestMediaConsistency(evidenceManifest, mediaManifest, errors);
  await verifyGitAttributes(root, mediaManifest, errors);
  await verifyReferencedPaths(root, evidenceManifest, evidenceManifestPath, errors);
  await verifyMediaAssets(root, mediaManifest, {
    file: mediaManifestPath,
    errors,
    warnings,
    optionalMediaInspector: options.optionalMediaInspector
  });
  await verifyPackageFacts(root, evidenceManifest, errors);
  await verifyDocumentation(root, evidenceManifest, errors);
  await verifyCiConfiguration(root, evidenceManifest, errors);
  await verifyLiveReport(root, evidenceManifest, errors);

  return buildResult(errors, warnings, evidenceManifest, mediaManifest);
}

function verifyManifestMediaConsistency(evidenceManifest, mediaManifest, errors) {
  const assets = new Map(mediaManifest.assets.map((asset) => [asset.path, asset]));
  const primary = evidenceManifest.evidence.primary_demo;
  const mediaPrimary = mediaManifest.assets.find((asset) => asset.classification === 'primary');
  const primaryAsset = assets.get(primary.path);
  if (mediaPrimary?.path !== primary.path) {
    errors.push(diagnostic(
      MEDIA_MANIFEST_PATH,
      '$.assets',
      `the sole primary media path ${JSON.stringify(mediaPrimary?.path)} does not match the evidence manifest primary demo ${JSON.stringify(primary.path)}`
    ));
  }
  if (!primaryAsset) {
    errors.push(diagnostic(
      MEDIA_MANIFEST_PATH,
      '$.assets',
      `does not inventory the primary demo ${primary.path}`
    ));
  } else {
    if (primaryAsset.classification !== primary.classification) {
      errors.push(diagnostic(
        MEDIA_MANIFEST_PATH,
        `$.assets[${mediaManifest.assets.indexOf(primaryAsset)}].classification`,
        `${primary.path} classification ${JSON.stringify(primaryAsset.classification)} does not match the evidence manifest classification ${JSON.stringify(primary.classification)}`
      ));
    }
    if (primaryAsset.status !== primary.status) {
      errors.push(diagnostic(
        MEDIA_MANIFEST_PATH,
        '$.assets',
        `${primary.path} status ${primaryAsset.status} does not match the evidence manifest status ${primary.status}`
      ));
    }
    if (primaryAsset.duration_seconds !== primary.duration_seconds) {
      errors.push(diagnostic(
        MEDIA_MANIFEST_PATH,
        '$.assets',
        `${primary.path} duration does not match the evidence manifest`
      ));
    }
  }

  const report = evidenceManifest.evidence.live_report;
  for (const [field, reportPath] of [
    ['markdown_path', report.markdown_path],
    ['json_path', report.json_path],
    ['record_path', report.record_path]
  ]) {
    const asset = assets.get(reportPath);
    if (!asset) {
      errors.push(diagnostic(
        MEDIA_MANIFEST_PATH,
        '$.assets',
        `does not inventory $.evidence.live_report.${field}: ${reportPath}`
      ));
    } else if (asset.status !== report.status) {
      errors.push(diagnostic(
        MEDIA_MANIFEST_PATH,
        '$.assets',
        `${reportPath} status ${asset.status} does not match the Live report status ${report.status}`
      ));
    }
  }
  if (evidenceManifest.evidence.structured_output_sample.path !== report.json_path) {
    errors.push(diagnostic(
      EVIDENCE_MANIFEST_PATH,
      '$.evidence.structured_output_sample.path',
      'must equal $.evidence.live_report.json_path'
    ));
  }
  if (
    primary.relationship_to_live_report !== report.relationship_to_primary_demo
  ) {
    errors.push(diagnostic(
      EVIDENCE_MANIFEST_PATH,
      '$.evidence.live_report.relationship_to_primary_demo',
      'must match $.evidence.primary_demo.relationship_to_live_report'
    ));
  }
}

async function readJsonDocument(root, relativePath, errors) {
  const pathError = safeRelativePathError(relativePath);
  if (pathError) {
    errors.push(diagnostic(relativePath, '$', pathError));
    return null;
  }
  try {
    const target = await resolveExistingFileWithinRoot(root, relativePath);
    const text = await fs.readFile(target, 'utf8');
    return JSON.parse(text);
  } catch (error) {
    if (error?.code === 'ENOENT') {
      errors.push(diagnostic(relativePath, '$', 'file does not exist'));
    } else if (error instanceof SyntaxError) {
      errors.push(diagnostic(relativePath, '$', `malformed JSON: ${error.message}`));
    } else {
      errors.push(diagnostic(relativePath, '$', `unable to read: ${safeErrorMessage(error)}`));
    }
    return null;
  }
}

async function readFileWithinRoot(root, relativePath, encoding) {
  const pathError = safeRelativePathError(relativePath);
  if (pathError) {
    const error = new Error(pathError);
    error.code = 'INVALID_REPOSITORY_PATH';
    throw error;
  }
  const target = await resolveExistingFileWithinRoot(root, relativePath);
  return fs.readFile(target, encoding);
}

async function verifyGitAttributes(root, mediaManifest, errors) {
  let text;
  try {
    text = await readFileWithinRoot(root, GIT_ATTRIBUTES_PATH, 'utf8');
  } catch (error) {
    if (error?.code === 'ENOENT') {
      errors.push(diagnostic(
        GIT_ATTRIBUTES_PATH,
        '$',
        'required repository checkout policy file does not exist'
      ));
    } else {
      errors.push(diagnostic(
        GIT_ATTRIBUTES_PATH,
        '$',
        `unable to read repository checkout policy: ${safeErrorMessage(error)}`
      ));
    }
    return;
  }

  const rules = parseGitAttributes(text, errors);
  const globalRules = rules.filter((rule) => rule.pattern === '*');
  const globalAttributes = resolveGitAttributes(globalRules, 'checkout-policy-probe.txt');
  if (
    globalAttributes.get('text') !== 'auto' ||
    globalAttributes.get('eol') !== 'lf'
  ) {
    errors.push(diagnostic(
      GIT_ATTRIBUTES_PATH,
      '$',
      'repository text checkout must be pinned with "* text=auto eol=lf"'
    ));
  }

  for (const rule of rules) {
    for (const attribute of rule.attributes) {
      if (attribute.name === 'eol' && attribute.value !== 'lf') {
        errors.push(diagnostic(
          GIT_ATTRIBUTES_PATH,
          `line ${rule.line}`,
          `repository text checkout policy must not override eol=lf with ${JSON.stringify(attribute.raw)}`
        ));
      }
    }
  }

  const textualAssets = Array.isArray(mediaManifest?.assets)
    ? mediaManifest.assets.filter((asset) =>
      asset?.file_type === 'markdown' || asset?.file_type === 'json'
    )
    : [];
  for (const asset of textualAssets) {
    if (typeof asset.path !== 'string' || safeRelativePathError(asset.path)) continue;
    const attributes = resolveGitAttributes(rules, asset.path);
    const textAttribute = attributes.get('text');
    if (
      !['auto', true].includes(textAttribute) ||
      attributes.get('eol') !== 'lf'
    ) {
      errors.push(diagnostic(
        GIT_ATTRIBUTES_PATH,
        asset.path,
        `integrity-protected text must resolve to text with eol=lf; found text=${formatAttributeValue(textAttribute)}, eol=${formatAttributeValue(attributes.get('eol'))}`
      ));
    }
  }

  for (const extension of REQUIRED_BINARY_EXTENSIONS) {
    const probePath = `checkout-policy-probe/asset.${extension}`;
    const attributes = resolveGitAttributes(rules, probePath);
    if (attributes.get('text') !== false) {
      errors.push(diagnostic(
        GIT_ATTRIBUTES_PATH,
        `*.${extension}`,
        `binary extension *.${extension} must disable text conversion with "binary" or "-text"`
      ));
    }
  }
}

function parseGitAttributes(text, errors) {
  const rules = [];
  const lines = String(text).split(/\r\n|\r|\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const trimmed = lines[index].trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const tokens = trimmed.split(/\s+/);
    const pattern = tokens.shift();
    const line = index + 1;
    if (
      !pattern ||
      tokens.length === 0 ||
      pattern.startsWith('!') ||
      pattern.startsWith('[attr]') ||
      /[\\"']/.test(pattern)
    ) {
      errors.push(diagnostic(
        GIT_ATTRIBUTES_PATH,
        `line ${line}`,
        'unsupported or malformed attribute rule; use unquoted repository-relative glob patterns'
      ));
      continue;
    }

    let matcher;
    try {
      matcher = compileGitAttributesPattern(pattern);
    } catch (error) {
      errors.push(diagnostic(
        GIT_ATTRIBUTES_PATH,
        `line ${line}`,
        `unsupported attribute pattern ${JSON.stringify(pattern)}: ${safeErrorMessage(error)}`
      ));
      continue;
    }

    const attributes = [];
    let malformed = false;
    for (const token of tokens) {
      const parsed = parseGitAttributeToken(token);
      if (!parsed) {
        errors.push(diagnostic(
          GIT_ATTRIBUTES_PATH,
          `line ${line}`,
          `unsupported attribute token ${JSON.stringify(token)}`
        ));
        malformed = true;
        continue;
      }
      attributes.push(...parsed);
    }
    if (!malformed) rules.push({ pattern, matcher, attributes, line });
  }
  return rules;
}

function parseGitAttributeToken(token) {
  if (token === 'binary') {
    return [
      { name: 'binary', value: true, raw: token },
      { name: 'diff', value: false, raw: token },
      { name: 'merge', value: false, raw: token },
      { name: 'text', value: false, raw: token }
    ];
  }
  const match = String(token).match(/^([!-]?)([A-Za-z0-9][A-Za-z0-9_.-]*)(?:=(\S+))?$/);
  if (!match) return null;
  const [, prefix, name, assignedValue] = match;
  if (prefix && assignedValue !== undefined) return null;
  let value = true;
  if (prefix === '-') value = false;
  else if (prefix === '!') value = null;
  else if (assignedValue !== undefined) value = assignedValue;
  return [{ name, value, raw: token }];
}

function compileGitAttributesPattern(pattern) {
  if (/[\[\]]/.test(pattern)) {
    throw new Error('character classes are not supported by this repository policy parser');
  }
  const normalized = pattern.replace(/^\/+/, '');
  let source = '';
  for (let index = 0; index < normalized.length; index += 1) {
    const character = normalized[index];
    if (character === '*') {
      if (normalized[index + 1] === '*') {
        while (normalized[index + 1] === '*') index += 1;
        if (normalized[index + 1] === '/') {
          source += '(?:.*/)?';
          index += 1;
        } else {
          source += '.*';
        }
      } else {
        source += '[^/]*';
      }
    } else if (character === '?') {
      source += '[^/]';
    } else {
      source += character.replace(/[|\\{}()[\]^$+?.]/g, '\\$&');
    }
  }
  return {
    basenameOnly: !normalized.includes('/'),
    expression: new RegExp(`^${source}$`)
  };
}

function resolveGitAttributes(rules, relativePath) {
  const normalizedPath = String(relativePath).replace(/\\/g, '/').replace(/^\/+/, '');
  const basename = path.posix.basename(normalizedPath);
  const resolved = new Map();
  for (const rule of rules) {
    const candidate = rule.matcher.basenameOnly ? basename : normalizedPath;
    if (!rule.matcher.expression.test(candidate)) continue;
    for (const attribute of rule.attributes) {
      if (attribute.value === null) resolved.delete(attribute.name);
      else resolved.set(attribute.name, attribute.value);
    }
  }
  return resolved;
}

function formatAttributeValue(value) {
  if (value === undefined) return 'unspecified';
  if (value === true) return 'set';
  if (value === false) return 'unset';
  return JSON.stringify(value);
}

async function verifyReferencedPaths(root, manifest, manifestFile, errors) {
  const records = collectPathRecords(manifest);
  const seen = new Set();
  for (const record of records) {
    if (seen.has(record.value)) continue;
    seen.add(record.value);
    const pathError = safeRelativePathError(record.value);
    if (pathError) continue;
    try {
      await resolveExistingFileWithinRoot(root, record.value);
    } catch (error) {
      if (error?.code === 'ENOENT') {
        errors.push(diagnostic(manifestFile, record.field, `referenced file is missing: ${record.value}`));
      } else if (error?.code === 'OUTSIDE_REPOSITORY') {
        errors.push(diagnostic(
          manifestFile,
          record.field,
          `referenced path resolves outside the repository: ${record.value}`
        ));
      } else if (error?.code === 'NOT_A_FILE') {
        errors.push(diagnostic(manifestFile, record.field, `${record.value} is not a file`));
      } else {
        errors.push(diagnostic(
          manifestFile,
          record.field,
          `unable to inspect ${record.value}: ${safeErrorMessage(error)}`
        ));
      }
    }
  }
}

async function verifyMediaAssets(root, mediaManifest, options = {}) {
  const file = options.file || MEDIA_MANIFEST_PATH;
  const errors = options.errors || [];
  const warnings = options.warnings || [];
  for (let index = 0; index < mediaManifest.assets.length; index += 1) {
    const asset = mediaManifest.assets[index];
    const field = `$.assets[${index}]`;
    const pathError = safeRelativePathError(asset.path);
    if (pathError) continue;
    let absolute;
    let buffer;
    try {
      absolute = await resolveExistingFileWithinRoot(root, asset.path);
      buffer = await fs.readFile(absolute);
    } catch (error) {
      if (error?.code === 'ENOENT') {
        const scopeGuidance = REDUCED_PACKAGE_MEDIA_PATHS.includes(asset.path)
          ? ` ${VERIFICATION_SCOPE} verification requires the complete source archive; the npm package intentionally omits the large MP4 evidence files.`
          : '';
        errors.push(diagnostic(
          file,
          `${field}.path`,
          `asset is missing: ${asset.path}.${scopeGuidance}`
        ));
      } else if (error?.code === 'OUTSIDE_REPOSITORY') {
        errors.push(diagnostic(
          file,
          `${field}.path`,
          `asset resolves outside the repository: ${asset.path}`
        ));
      } else if (error?.code === 'NOT_A_FILE') {
        errors.push(diagnostic(file, `${field}.path`, `asset is not a file: ${asset.path}`));
      } else {
        errors.push(diagnostic(
          file,
          `${field}.path`,
          `unable to read asset: ${safeErrorMessage(error)}`
        ));
      }
      continue;
    }
    if (buffer.length !== asset.size_bytes) {
      errors.push(diagnostic(
        file,
        `${field}.size_bytes`,
        `expected ${asset.size_bytes}, found ${buffer.length} for ${asset.path}`
      ));
    }
    const observedHash = createHash('sha256').update(buffer).digest('hex');
    if (observedHash !== asset.sha256) {
      errors.push(diagnostic(
        file,
        `${field}.sha256`,
        `SHA-256 mismatch for ${asset.path}: expected ${asset.sha256}, found ${observedHash}`
      ));
    }
    if (asset.file_type === 'markdown' || asset.file_type === 'json') {
      validateTextSafety(buffer.toString('utf8'), asset.path, errors);
    }
    if (asset.file_type === 'json') {
      try {
        validateTextSafety(JSON.parse(buffer.toString('utf8')), asset.path, errors);
      } catch (_error) {
        errors.push(diagnostic(
          file,
          field,
          `JSON evidence asset is malformed: ${asset.path}`
        ));
      }
    }
    try {
      const inspection = inspectMediaBuffer(buffer, asset.file_type);
      if (asset.file_type === 'png') {
        if (
          inspection.width !== asset.dimensions.width ||
          inspection.height !== asset.dimensions.height
        ) {
          errors.push(diagnostic(
            file,
            `${field}.dimensions`,
            `expected ${asset.dimensions.width}x${asset.dimensions.height}, found ${inspection.width}x${inspection.height}`
          ));
        }
      }
      if (
        asset.file_type === 'mp4' &&
        inspection.durationSeconds !== asset.duration_seconds
      ) {
        errors.push(diagnostic(
          file,
          `${field}.duration_seconds`,
          `expected ${asset.duration_seconds}, found ${inspection.durationSeconds}`
        ));
      }
    } catch (error) {
      errors.push(diagnostic(
        file,
        field,
        `unable to inspect ${asset.path}: ${safeErrorMessage(error)}`
      ));
    }

    if (typeof options.optionalMediaInspector === 'function') {
      try {
        await options.optionalMediaInspector(absolute, asset);
      } catch (error) {
        if (['ENOENT', 'ENOSYS', 'UNAVAILABLE'].includes(error?.code)) {
          warnings.push(diagnostic(
            file,
            field,
            `optional media inspector unavailable for ${asset.path}; standard-library checks completed`,
            'warning'
          ));
        } else {
          errors.push(diagnostic(
            file,
            field,
            `optional media inspector failed for ${asset.path}: ${safeErrorMessage(error)}`
          ));
        }
      }
    }
  }
  return { errors, warnings };
}

function inspectMediaBuffer(buffer, fileType) {
  if (fileType === 'png') return parsePngDimensions(buffer);
  if (fileType === 'mp4') return { durationSeconds: parseMp4Duration(buffer) };
  return {};
}

function parsePngDimensions(buffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!Buffer.isBuffer(buffer) || buffer.length < 24 || !buffer.subarray(0, 8).equals(signature)) {
    throw new Error('invalid PNG signature or truncated IHDR');
  }
  if (buffer.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error('PNG does not begin with an IHDR chunk');
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  if (width < 1 || height < 1) throw new Error('PNG dimensions must be positive');
  return { width, height };
}

function parseMp4Duration(buffer) {
  if (!Buffer.isBuffer(buffer)) throw new Error('MP4 input must be a Buffer');
  const movieHeader = findMp4Box(buffer, 'mvhd');
  if (!movieHeader || movieHeader.payloadStart + 1 > movieHeader.end) {
    throw new Error('MP4 mvhd box was not found or is truncated');
  }
  const index = movieHeader.payloadStart;
  const version = buffer[index];
  let timescale;
  let duration;
  if (version === 0) {
    if (index + 20 > movieHeader.end) throw new Error('version 0 MP4 mvhd box is truncated');
    timescale = buffer.readUInt32BE(index + 12);
    duration = buffer.readUInt32BE(index + 16);
  } else if (version === 1) {
    if (index + 32 > movieHeader.end) throw new Error('version 1 MP4 mvhd box is truncated');
    timescale = buffer.readUInt32BE(index + 20);
    duration = Number(buffer.readBigUInt64BE(index + 24));
  } else {
    throw new Error(`unsupported MP4 mvhd version ${version}`);
  }
  if (!timescale || !Number.isFinite(duration)) {
    throw new Error('MP4 mvhd duration metadata is invalid');
  }
  return duration / timescale;
}

function findMp4Box(buffer, targetType, start = 0, end = buffer.length) {
  let offset = start;
  while (offset + 8 <= end) {
    let size = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    let headerSize = 8;
    if (size === 1) {
      if (offset + 16 > end) throw new Error(`MP4 ${type} extended-size header is truncated`);
      size = Number(buffer.readBigUInt64BE(offset + 8));
      headerSize = 16;
    } else if (size === 0) {
      size = end - offset;
    }
    if (!Number.isSafeInteger(size) || size < headerSize || offset + size > end) {
      throw new Error(`MP4 ${type} box size is invalid`);
    }
    const box = {
      payloadStart: offset + headerSize,
      end: offset + size
    };
    if (type === targetType) return box;
    if (type === 'moov') {
      const nested = findMp4Box(buffer, targetType, box.payloadStart, box.end);
      if (nested) return nested;
    }
    offset += size;
  }
  return null;
}

async function verifyPackageFacts(root, manifest, errors) {
  let packageMetadata;
  try {
    packageMetadata = JSON.parse(await readFileWithinRoot(root, 'package.json', 'utf8'));
  } catch (error) {
    errors.push(diagnostic('package.json', '$', `unable to parse package metadata: ${safeErrorMessage(error)}`));
    return;
  }
  if (packageMetadata.name !== manifest.repository.name) {
    errors.push(diagnostic(
      EVIDENCE_MANIFEST_PATH,
      '$.repository.name',
      `does not match package.json name ${JSON.stringify(packageMetadata.name)}`
    ));
  }
  if (packageMetadata.version !== manifest.repository.package_version) {
    errors.push(diagnostic(
      EVIDENCE_MANIFEST_PATH,
      '$.repository.package_version',
      `does not match package.json version ${packageMetadata.version}`
    ));
  }
  if (packageMetadata.engines?.node !== manifest.repository.node_support) {
    errors.push(diagnostic(
      EVIDENCE_MANIFEST_PATH,
      '$.repository.node_support',
      `does not match package.json engines.node ${JSON.stringify(packageMetadata.engines?.node)}`
    ));
  }
  const repositoryUrl = String(packageMetadata.repository?.url || '')
    .replace(/^git\+/, '')
    .replace(/\.git$/, '');
  if (repositoryUrl !== manifest.repository.url) {
    errors.push(diagnostic(
      EVIDENCE_MANIFEST_PATH,
      '$.repository.url',
      `does not match package.json repository URL ${repositoryUrl}`
    ));
  }
  if (packageMetadata.scripts?.['evidence:verify'] !== 'node scripts/verify_evidence.js') {
    errors.push(diagnostic(
      'package.json',
      '$.scripts.evidence:verify',
      'must equal "node scripts/verify_evidence.js"'
    ));
  }
  if (packageMetadata.scripts?.['package:smoke'] !== 'node scripts/package_smoke.js') {
    errors.push(diagnostic(
      'package.json',
      '$.scripts.package:smoke',
      'must equal "node scripts/package_smoke.js"'
    ));
  }
}

async function verifyDocumentation(root, manifest, errors) {
  const required = {
    'README.md': [
      'docs/evidence/evidence-manifest.json',
      'docs/evidence/media-integrity.json',
      'npm run evidence:verify',
      'docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4',
      'docs/evidence/live-report-2026-07-22.md',
      'docs/evidence/live-report-2026-07-22.json',
      '.github/workflows/ci.yml',
      'docs/RELEASE_READINESS.md',
      `${manifest.evidence.tests.tests_passed}/${manifest.evidence.tests.tests_total}`,
      `${manifest.evidence.offline_evaluation.checks_passed}/${manifest.evidence.offline_evaluation.checks_total}`,
      'separate',
      VERIFICATION_SCOPE,
      'npm run package:smoke',
      'no OCR',
      'manual visual privacy review'
    ],
    'docs/RELEASE_READINESS.md': [
      'v1.2.0',
      'npm ci',
      'npm run evidence:verify',
      'npm run package:smoke',
      'evidence/live-report-2026-07-22.md',
      'evidence/live-report-2026-07-22.json',
      VERIFICATION_SCOPE,
      'manual visual privacy review',
      'not recorded as completed',
      'git tag',
      'git push',
      'gh release create'
    ]
  };
  for (const [relativePath, tokens] of Object.entries(required)) {
    let text;
    try {
      text = await readFileWithinRoot(root, relativePath, 'utf8');
    } catch (error) {
      errors.push(diagnostic(relativePath, '$', `unable to read documentation: ${safeErrorMessage(error)}`));
      continue;
    }
    for (const token of tokens) {
      if (!text.includes(token)) {
        errors.push(diagnostic(
          relativePath,
          '$',
          `missing required reviewer reference ${JSON.stringify(token)}`
        ));
      }
    }
    validateTextSafety(text, relativePath, errors);
  }
}

async function verifyCiConfiguration(root, manifest, errors) {
  const relativePath = manifest.evidence.ci.workflow_path;
  let text;
  try {
    text = await readFileWithinRoot(root, relativePath, 'utf8');
  } catch (error) {
    errors.push(diagnostic(relativePath, '$', `unable to read CI workflow: ${safeErrorMessage(error)}`));
    return;
  }
  const uncommentedText = text
    .split(/\r\n|\r|\n/)
    .filter((line) => !/^\s*#/.test(line))
    .join('\n');
  const activeCommands = new Set(extractCiRunCommands(text));
  for (const osName of manifest.evidence.ci.operating_systems) {
    if (!uncommentedText.includes(osName)) {
      errors.push(diagnostic(relativePath, '$.jobs', `missing configured operating system ${osName}`));
    }
  }
  for (const nodeVersion of manifest.evidence.ci.node_versions) {
    if (!uncommentedText.includes(nodeVersion)) {
      errors.push(diagnostic(relativePath, '$.jobs', `missing configured Node version ${nodeVersion}`));
    }
  }
  for (const command of REQUIRED_CI_COMMANDS) {
    if (!activeCommands.has(command)) {
      errors.push(diagnostic(relativePath, '$.jobs', `missing deterministic command ${command}`));
    }
  }
}

function extractCiRunCommands(text) {
  if (typeof text !== 'string') return [];
  const lines = text.split(/\r\n|\r|\n/);
  const commands = [];
  let jobsIndent = null;
  let jobIndent = null;
  let stepsIndent = null;
  let stepIndent = null;

  for (const line of lines) {
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const indentation = line.match(/^\s*/)[0].replace(/\t/g, '  ').length;
    const content = stripYamlInlineComment(line.trim()).trim();

    if (indentation === 0) {
      if (content === 'jobs:') {
        jobsIndent = 0;
        jobIndent = null;
        stepsIndent = null;
        stepIndent = null;
      } else {
        jobsIndent = null;
        jobIndent = null;
        stepsIndent = null;
        stepIndent = null;
      }
      continue;
    }
    if (jobsIndent === null) continue;

    if (
      indentation === jobsIndent + 2 &&
      /^[A-Za-z0-9_.-]+:\s*$/.test(content)
    ) {
      jobIndent = indentation;
      stepsIndent = null;
      stepIndent = null;
      continue;
    }
    if (jobIndent === null || indentation <= jobIndent) continue;

    if (indentation === jobIndent + 2 && content === 'steps:') {
      stepsIndent = indentation;
      stepIndent = null;
      continue;
    }
    if (stepsIndent === null) continue;
    if (indentation <= stepsIndent) {
      stepsIndent = null;
      stepIndent = null;
      continue;
    }

    if (indentation === stepsIndent + 2) {
      if (!content.startsWith('-')) {
        stepIndent = null;
        continue;
      }
      stepIndent = indentation;
      const inlineStep = content.slice(1).trim();
      const inlineRun = /^run:\s*(.*?)\s*$/.exec(inlineStep);
      const command = inlineRun ? parseSingleLineCiCommand(inlineRun[1]) : null;
      if (command) commands.push(command);
      continue;
    }

    if (stepIndent !== null && indentation === stepIndent + 2) {
      const run = /^run:\s*(.*?)\s*$/.exec(content);
      const command = run ? parseSingleLineCiCommand(run[1]) : null;
      if (command) commands.push(command);
    }
  }
  return commands;
}

function parseSingleLineCiCommand(value) {
  const scalar = stripYamlInlineComment(value).trim();
  if (!scalar || /^[|>][+-]?$/.test(scalar)) return null;
  const command = normalizeCiCommand(unquoteYamlScalar(scalar));
  return command && !command.startsWith('#') ? command : null;
}

function normalizeCiCommand(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function stripYamlInlineComment(value) {
  let singleQuoted = false;
  let doubleQuoted = false;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character === "'" && !doubleQuoted) {
      if (singleQuoted && value[index + 1] === "'") {
        index += 1;
      } else {
        singleQuoted = !singleQuoted;
      }
    } else if (character === '"' && !singleQuoted && value[index - 1] !== '\\') {
      doubleQuoted = !doubleQuoted;
    } else if (
      character === '#' &&
      !singleQuoted &&
      !doubleQuoted &&
      (index === 0 || /\s/.test(value[index - 1]))
    ) {
      return value.slice(0, index);
    }
  }
  return value;
}

function unquoteYamlScalar(value) {
  if (value.length < 2) return value;
  if (value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, -1).replace(/''/g, "'");
  }
  if (value.startsWith('"') && value.endsWith('"')) {
    try {
      return JSON.parse(value);
    } catch (_error) {
      return value;
    }
  }
  return value;
}

async function verifyLiveReport(root, manifest, errors) {
  const record = manifest.evidence.live_report;
  const outputSample = manifest.evidence.structured_output_sample;
  let report;
  let executionRecord;
  try {
    report = JSON.parse(await readFileWithinRoot(root, record.json_path, 'utf8'));
  } catch (error) {
    errors.push(diagnostic(record.json_path, '$', `unable to parse Live report JSON: ${safeErrorMessage(error)}`));
    return;
  }
  try {
    executionRecord = await readFileWithinRoot(root, record.record_path, 'utf8');
  } catch (error) {
    errors.push(diagnostic(record.record_path, '$', `unable to read Live execution record: ${safeErrorMessage(error)}`));
    return;
  }

  const provenance = report?.provenance;
  const fixedExpected = [
    [report?.formatVersion, STRUCTURED_OUTPUT_FORMAT_VERSION, '$.formatVersion'],
    [provenance?.mode, 'live', '$.provenance.mode'],
    [provenance?.model, 'hy3', '$.provenance.model'],
    [provenance?.validation?.schema, 'passed', '$.provenance.validation.schema'],
    [provenance?.validation?.evidence, 'passed', '$.provenance.validation.evidence'],
    [provenance?.provider?.finishReason, 'stop', '$.provenance.provider.finishReason'],
    [provenance?.outputFormatVersion, STRUCTURED_OUTPUT_FORMAT_VERSION, '$.provenance.outputFormatVersion'],
    [provenance?.streaming, true, '$.provenance.streaming']
  ];
  for (const [actual, wanted, field] of fixedExpected) {
    if (actual !== wanted) {
      errors.push(diagnostic(record.json_path, field, `expected ${JSON.stringify(wanted)}, found ${JSON.stringify(actual)}`));
    }
  }

  const claimComparisons = [
    [provenance?.mode, record.mode, '$.provenance.mode', '$.evidence.live_report.mode'],
    [provenance?.model, record.model, '$.provenance.model', '$.evidence.live_report.model'],
    [
      provenance?.providerHost,
      record.provider_host,
      '$.provenance.providerHost',
      '$.evidence.live_report.provider_host'
    ],
    [
      provenance?.generatedAt,
      record.generated_at,
      '$.provenance.generatedAt',
      '$.evidence.live_report.generated_at'
    ],
    [
      provenance?.validation?.schema,
      record.schema_validation,
      '$.provenance.validation.schema',
      '$.evidence.live_report.schema_validation'
    ],
    [
      provenance?.validation?.evidence,
      record.evidence_validation,
      '$.provenance.validation.evidence',
      '$.evidence.live_report.evidence_validation'
    ],
    [
      report?.formatVersion,
      outputSample.format_version,
      '$.formatVersion',
      '$.evidence.structured_output_sample.format_version'
    ],
    [
      provenance?.outputFormatVersion,
      outputSample.format_version,
      '$.provenance.outputFormatVersion',
      '$.evidence.structured_output_sample.format_version'
    ],
    [
      provenance?.tool?.version,
      record.tool_version,
      '$.provenance.tool.version',
      '$.evidence.live_report.tool_version'
    ]
  ];
  for (const [actual, claimed, reportField, manifestField] of claimComparisons) {
    if (actual !== claimed) {
      errors.push(diagnostic(
        record.json_path,
        reportField,
        `does not match evidence manifest ${manifestField}: manifest claims ${JSON.stringify(claimed)}, report contains ${JSON.stringify(actual)}`
      ));
    }
  }

  if (!isCanonicalIsoTimestamp(provenance?.generatedAt)) {
    errors.push(diagnostic(
      record.json_path,
      '$.provenance.generatedAt',
      'must be a canonical UTC ISO-8601 timestamp with millisecond precision'
    ));
  }

  for (const input of ['specification', 'diff']) {
    const hash = provenance?.inputs?.[input]?.sha256;
    const claimedHash = record.inputs?.[input]?.sha256;
    if (!/^[a-f0-9]{64}$/.test(String(hash || ''))) {
      errors.push(diagnostic(
        record.json_path,
        `$.provenance.inputs.${input}.sha256`,
        'must be a lowercase SHA-256 hex digest'
      ));
    }
    if (hash !== claimedHash) {
      errors.push(diagnostic(
        record.json_path,
        `$.provenance.inputs.${input}.sha256`,
        `does not match evidence manifest $.evidence.live_report.inputs.${input}.sha256`
      ));
    }
    if (!executionRecord.includes(String(hash || ''))) {
      errors.push(diagnostic(
        record.record_path,
        '$',
        `does not contain the ${input} SHA-256 from the structured Live report`
      ));
    }
  }

  const modeRecord = manifest.product.modes.find((mode) => mode?.id === record.mode);
  if (!modeRecord) {
    errors.push(diagnostic(
      EVIDENCE_MANIFEST_PATH,
      '$.evidence.live_report.mode',
      'does not identify a declared product mode'
    ));
  } else {
    if (modeRecord.model !== record.model) {
      errors.push(diagnostic(
        EVIDENCE_MANIFEST_PATH,
        '$.evidence.live_report.model',
        `does not match $.product.modes[${record.mode}].model`
      ));
    }
    if (modeRecord.status !== record.status || modeRecord.executed !== true) {
      errors.push(diagnostic(
        EVIDENCE_MANIFEST_PATH,
        '$.evidence.live_report.mode',
        'must identify an executed mode with the same live_verified status'
      ));
    }
  }

  const matchingEndpoint = manifest.product.endpoints.find((endpoint) => {
    if (endpoint?.executed !== true || endpoint.status !== record.status) return false;
    try {
      return new URL(endpoint.base_url).hostname === record.provider_host;
    } catch (_error) {
      return false;
    }
  });
  if (!matchingEndpoint) {
    errors.push(diagnostic(
      EVIDENCE_MANIFEST_PATH,
      '$.evidence.live_report.provider_host',
      'must match the canonical hostname of an executed live_verified endpoint'
    ));
  }

  verifyExecutionRecordClaims(executionRecord, record, provenance, errors);
}

function verifyExecutionRecordClaims(executionRecord, record, provenance, errors) {
  const fields = parseMarkdownTableFields(executionRecord);
  const comparisons = [
    ['Provider host', record.provider_host],
    ['Selected model', record.model],
    ['Generated', record.generated_at],
    ['Specification SHA-256', record.inputs?.specification?.sha256],
    ['Diff SHA-256', record.inputs?.diff?.sha256],
    ['Finish reason', provenance?.provider?.finishReason]
  ];
  for (const [label, expected] of comparisons) {
    if (fields.get(label) !== expected) {
      errors.push(diagnostic(
        record.record_path,
        '$',
        `${label} does not match the structured Live report and evidence manifest`
      ));
    }
  }
  for (const [label, expected] of [
    ['Schema validation', record.schema_validation],
    ['Evidence validation', record.evidence_validation]
  ]) {
    if (String(fields.get(label) || '').toLowerCase() !== expected) {
      errors.push(diagnostic(
        record.record_path,
        '$',
        `${label} does not match the structured Live report and evidence manifest`
      ));
    }
  }
  const recordedMode = String(fields.get('Mode / transport') || '')
    .split('/')[0]
    .trim()
    .toLowerCase();
  if (recordedMode !== record.mode) {
    errors.push(diagnostic(
      record.record_path,
      '$',
      'Mode / transport does not match the structured Live report and evidence manifest'
    ));
  }
}

function parseMarkdownTableFields(text) {
  const fields = new Map();
  for (const line of String(text || '').split(/\r\n|\r|\n/)) {
    const match = /^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/.exec(line);
    if (!match) continue;
    const label = match[1].trim();
    const value = match[2].trim();
    if (label === 'Field' || /^-+$/.test(label)) continue;
    fields.set(label, unwrapMarkdownCode(value));
  }
  return fields;
}

function unwrapMarkdownCode(value) {
  const match = /^`([^`]*)`$/.exec(value);
  return match ? match[1] : value;
}

function validateStatusesRecursively(value, file, field, errors) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => validateStatusesRecursively(item, file, `${field}[${index}]`, errors));
    return;
  }
  if (!isPlainObject(value)) return;
  for (const [key, child] of Object.entries(value)) {
    const childField = `${field}.${key}`;
    if (key === 'status' && !STATUS_VOCABULARY.includes(child)) {
      errors.push(diagnostic(
        file,
        childField,
        `invalid evidence status ${JSON.stringify(child)}; expected one of: ${STATUS_VOCABULARY.join(', ')}`
      ));
    }
    validateStatusesRecursively(child, file, childField, errors);
  }
}

function validatePathsRecursively(value, file, field, errors) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => validatePathsRecursively(item, file, `${field}[${index}]`, errors));
    return;
  }
  if (!isPlainObject(value)) return;
  for (const [key, child] of Object.entries(value)) {
    const childField = `${field}.${key}`;
    if (PATH_KEYS.has(key)) {
      const values = Array.isArray(child) ? child : [child];
      values.forEach((item, index) => {
        const itemField = Array.isArray(child) ? `${childField}[${index}]` : childField;
        const pathError = safeRelativePathError(item);
        if (pathError) errors.push(diagnostic(file, itemField, pathError));
      });
    }
    validatePathsRecursively(child, file, childField, errors);
  }
}

function collectPathRecords(value, field = '$', records = []) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectPathRecords(item, `${field}[${index}]`, records));
    return records;
  }
  if (!isPlainObject(value)) return records;
  for (const [key, child] of Object.entries(value)) {
    const childField = `${field}.${key}`;
    if (PATH_KEYS.has(key)) {
      const values = Array.isArray(child) ? child : [child];
      values.forEach((item, index) => {
        if (typeof item === 'string') {
          records.push({
            field: Array.isArray(child) ? `${childField}[${index}]` : childField,
            value: item
          });
        }
      });
    }
    collectPathRecords(child, childField, records);
  }
  return records;
}

function safeRelativePathError(value) {
  if (typeof value !== 'string' || !value) return 'must be a non-empty repository-relative path';
  if (value.includes('\\')) return 'must use POSIX separators';
  if (path.posix.isAbsolute(value) || path.win32.isAbsolute(value)) {
    return 'must not be an absolute path';
  }
  let decoded;
  try {
    decoded = decodeURIComponent(value);
  } catch (_error) {
    return 'contains invalid percent encoding';
  }
  const normalized = path.posix.normalize(decoded);
  if (
    normalized === '..' ||
    normalized.startsWith('../') ||
    normalized !== decoded ||
    decoded !== value
  ) {
    return 'must not contain traversal, encoded, redundant, or non-canonical segments';
  }
  return null;
}

async function resolveExistingFileWithinRoot(root, relativePath) {
  const resolvedRoot = await fs.realpath(root);
  const candidate = path.join(root, ...relativePath.split('/'));
  const resolvedTarget = await fs.realpath(candidate);
  const relative = path.relative(resolvedRoot, resolvedTarget);
  if (relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
    const error = new Error('Path resolves outside the repository.');
    error.code = 'OUTSIDE_REPOSITORY';
    throw error;
  }
  const stats = await fs.stat(resolvedTarget);
  if (!stats.isFile()) {
    const error = new Error('Path is not a file.');
    error.code = 'NOT_A_FILE';
    throw error;
  }
  return resolvedTarget;
}

function validateSanitizedUrl(value, file, field, errors) {
  if (typeof value !== 'string') return;
  let url;
  try {
    url = new URL(value);
  } catch (_error) {
    errors.push(diagnostic(file, field, 'must be a valid absolute URL'));
    return;
  }
  if (url.username || url.password || url.search || url.hash) {
    errors.push(diagnostic(file, field, 'must not contain credentials, a query string, or a fragment'));
  }
  if (url.protocol !== 'https:') {
    errors.push(diagnostic(file, field, 'must use HTTPS'));
  }
}

function validateTextSafety(value, file, errors, field = '$') {
  if (Array.isArray(value)) {
    value.forEach((item, index) => validateTextSafety(item, file, errors, `${field}[${index}]`));
    return errors;
  }
  if (isPlainObject(value)) {
    for (const [key, child] of Object.entries(value)) {
      validateTextSafety(child, file, errors, `${field}.${key}`);
    }
    return errors;
  }
  if (typeof value !== 'string') return errors;
  for (const entry of SECRET_PATTERNS) {
    if (entry.pattern.test(value)) {
      errors.push(diagnostic(file, field, `contains an obvious ${entry.name}`));
    }
  }
  for (const entry of PRIVATE_PATH_PATTERNS) {
    if (entry.pattern.test(value)) {
      errors.push(diagnostic(file, field, `contains a private local path (${entry.name})`));
    }
  }
  return errors;
}

function validateNonEmptyStringArray(value, file, field, errors, message) {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some((item) => typeof item !== 'string' || !item.trim())
  ) {
    errors.push(diagnostic(
      file,
      field,
      message || 'must be a non-empty array of non-empty strings'
    ));
  }
}

function validateLiveReportInputs(inputs, file, errors) {
  if (!isPlainObject(inputs)) {
    errors.push(diagnostic(
      file,
      '$.evidence.live_report.inputs',
      'must mirror the structured report input identities'
    ));
    return;
  }
  for (const input of ['specification', 'diff']) {
    const field = `$.evidence.live_report.inputs.${input}`;
    if (!isPlainObject(inputs[input])) {
      errors.push(diagnostic(file, field, 'must be an object'));
      continue;
    }
    if (!/^[a-f0-9]{64}$/.test(String(inputs[input].sha256 || ''))) {
      errors.push(diagnostic(
        file,
        `${field}.sha256`,
        'must be a lowercase SHA-256 hex digest'
      ));
    }
  }
}

function isCanonicalIsoTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) {
    return false;
  }
  const timestamp = new Date(value);
  return Number.isFinite(timestamp.getTime()) && timestamp.toISOString() === value;
}

function validateProviderHost(value, file, field, errors) {
  if (typeof value !== 'string' || !value) return;
  try {
    const parsed = new URL(`https://${value}`);
    if (
      parsed.hostname !== value ||
      parsed.host !== value ||
      parsed.pathname !== '/' ||
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash
    ) {
      throw new Error('not a canonical hostname');
    }
  } catch (_error) {
    errors.push(diagnostic(
      file,
      field,
      'must be a canonical lowercase provider hostname without scheme, port, path, query, or credentials'
    ));
  }
}

function requireValue(value, type, file, field, errors) {
  if (typeof value !== type || (type === 'string' && !value.trim())) {
    errors.push(diagnostic(file, field, `must be a non-empty ${type}`));
  }
}

function sameStringSet(actual, expected) {
  return Array.isArray(actual) &&
    actual.length === expected.length &&
    new Set(actual).size === actual.length &&
    expected.every((value) => actual.includes(value));
}

function safeErrorMessage(error) {
  const message = String(error?.message || error || 'unknown error');
  return message
    .replace(/\b[A-Za-z]:[\\/](?:Users|Documents and Settings)[\\/][^\s"'`]*/gi, '[local path]')
    .replace(/\/(?:Users|home|root)\/[^\s"'`]*/gi, '[local path]')
    .replace(/\bBearer\s+[^\s,;"']+/gi, 'Bearer [redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/gi, '[redacted]');
}

function buildResult(errors, warnings, evidenceManifest, mediaManifest) {
  const sortedErrors = [...errors].sort(compareDiagnostics);
  const sortedWarnings = [...warnings].sort(compareDiagnostics);
  return {
    ok: sortedErrors.length === 0,
    errors: sortedErrors,
    warnings: sortedWarnings,
    summary: {
      schema_version: SCHEMA_VERSION,
      assets_checked: mediaManifest?.assets?.length || 0,
      referenced_paths_checked: evidenceManifest
        ? new Set(collectPathRecords(evidenceManifest).map((record) => record.value)).size
        : 0,
      errors: sortedErrors.length,
      warnings: sortedWarnings.length,
      verification_scope: evidenceManifest?.verification?.scope || null,
      network_required: false,
      credential_required: false
    }
  };
}

function compareDiagnostics(left, right) {
  return `${left.file}:${left.field}:${left.message}`
    .localeCompare(`${right.file}:${right.field}:${right.message}`);
}

function formatDiagnostics(result) {
  const lines = [];
  for (const item of result.errors) {
    lines.push(`ERROR ${item.file}:${item.field}: ${item.message}`);
  }
  for (const item of result.warnings) {
    lines.push(`WARN  ${item.file}:${item.field}: ${item.message}`);
  }
  lines.push(
    result.ok
      ? `Evidence verification passed (${result.summary.verification_scope} scope): ${result.summary.assets_checked} assets, ${result.summary.referenced_paths_checked} referenced paths, offline and credential-free.`
      : `Evidence verification failed: ${result.summary.errors} error(s), ${result.summary.warnings} warning(s).`
  );
  return `${lines.join('\n')}\n`;
}

module.exports = {
  CLASSIFICATION_VOCABULARY,
  EVIDENCE_MANIFEST_PATH,
  EXPECTED_MEDIA_INSPECTION,
  EXPECTED_REPOSITORY_URL,
  GIT_ATTRIBUTES_PATH,
  MEDIA_MANIFEST_PATH,
  PRODUCTION_MEDIA_PATHS,
  SCHEMA_VERSION,
  STATUS_VOCABULARY,
  VERIFICATION_SCOPE,
  collectPathRecords,
  extractCiRunCommands,
  formatDiagnostics,
  inspectMediaBuffer,
  parseMp4Duration,
  parsePngDimensions,
  safeRelativePathError,
  validateEvidenceManifest,
  validateMediaManifest,
  validateTextSafety,
  verifyDocumentation,
  verifyCiConfiguration,
  verifyEvidence,
  verifyGitAttributes,
  verifyLiveReport,
  verifyManifestMediaConsistency,
  verifyPackageFacts,
  verifyMediaAssets
};
