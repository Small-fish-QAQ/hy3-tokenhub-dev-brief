'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');

const {
  CLASSIFICATION_VOCABULARY,
  EXPECTED_MEDIA_INSPECTION,
  GIT_ATTRIBUTES_PATH,
  SCHEMA_VERSION,
  STATUS_VOCABULARY,
  VERIFICATION_SCOPE,
  validateEvidenceManifest,
  validateMediaManifest,
  validateTextSafety,
  verifyCiConfiguration,
  verifyDocumentation,
  verifyEvidence,
  verifyGitAttributes,
  verifyLiveReport,
  verifyManifestMediaConsistency,
  verifyPackageFacts,
  verifyMediaAssets
} = require('../lib/evidence_manifest');

const SPECIFICATION_HASH = 'a'.repeat(64);
const DIFF_HASH = 'b'.repeat(64);
const RETAINED_LIVE_EVIDENCE_HASHES = Object.freeze({
  'docs/evidence/live-report-2026-07-22.json':
    'e777ad7fd4b053b7bb51f4448e86ba34f997f890eb1bb2a41e3c07f4fb794b2e',
  'docs/evidence/live-report-2026-07-22.md':
    '3ec604e7838ac35fcd7fd0e5c1a2d62154c2eef5207a71707d9df4372e7b9c45',
  'docs/evidence/live-verification-2026-07-22.md':
    '36a92144ea2087a397423c3fb16c2f862bcaa37e42f4129819e746e9b34dc85f'
});
const CANONICAL_GIT_ATTRIBUTES = [
  '* text=auto eol=lf',
  '',
  '*.png binary',
  '*.jpg binary',
  '*.jpeg binary',
  '*.gif binary',
  '*.webp binary',
  '*.mp4 binary',
  '*.pdf binary',
  ''
].join('\n');
const CANONICAL_SAMPLE_REPORT = Object.freeze({
  size_bytes: 5822,
  sha256: '1382282aa76ed788f04c614394e5689cf70d7b7581f42d7354fbd96886f1decc'
});

function completeEvidenceManifest() {
  return {
    schema_version: SCHEMA_VERSION,
    status_vocabulary: [...STATUS_VOCABULARY],
    repository: {
      name: 'synthetic',
      url: 'https://example.test/synthetic',
      package_version: '1.2.0',
      node_support: '>=18'
    },
    product: {
      forms: [{ id: 'cli', status: 'offline_verified', entry_points: ['cli.js'] }],
      modes: [
        {
          id: 'live',
          status: 'live_verified',
          executed: true,
          model: 'hy3'
        },
        {
          id: 'offline_fake',
          status: 'offline_verified',
          executed: true,
          model: 'hy3-offline-fake'
        }
      ],
      capabilities: [{ id: 'validation', status: 'offline_verified', paths: ['lib/check.js'] }],
      endpoints: [{
        provider: 'Synthetic',
        region: 'test',
        base_url: 'https://example.test/v1',
        status: 'live_verified',
        executed: true
      }]
    },
    evidence: {
      primary_demo: {
        status: 'live_verified',
        path: 'docs/assets/demo.mp4',
        duration_seconds: 1,
        classification: 'primary',
        relationship_to_live_report: 'separate_run'
      },
      live_report: {
        status: 'live_verified',
        markdown_path: 'docs/evidence/report.md',
        json_path: 'docs/evidence/report.json',
        record_path: 'docs/evidence/record.md',
        generated_at: '2026-01-01T00:00:00.000Z',
        tool_version: '1.1.0',
        mode: 'live',
        model: 'hy3',
        provider_host: 'example.test',
        schema_validation: 'passed',
        evidence_validation: 'passed',
        inputs: {
          specification: { sha256: SPECIFICATION_HASH },
          diff: { sha256: DIFF_HASH }
        },
        relationship_to_primary_demo: 'separate_run'
      },
      structured_output_sample: {
        status: 'live_verified',
        path: 'docs/evidence/report.json',
        format_version: '1.0'
      },
      tests: {
        status: 'offline_verified',
        command: 'npm test',
        tests_passed: 1,
        tests_total: 1,
        network_required: false
      },
      offline_evaluation: {
        status: 'offline_verified',
        command: 'npm run eval:offline',
        corpus_cases: 1,
        checks_passed: 1,
        checks_total: 1,
        network_required: false
      },
      ci: {
        status: 'configuration_only',
        workflow_path: '.github/workflows/ci.yml',
        operating_systems: ['ubuntu-latest'],
        node_versions: ['18.x'],
        package_smoke: 'npm pack --dry-run and npm run package:smoke',
        live_calls: false
      },
      security: {
        status: 'offline_verified',
        paths: ['test/security.test.js']
      },
      remote_link_check: {
        status: 'not_applicable',
        command: null
      }
    },
    verification: {
      status: 'offline_verified',
      scope: VERIFICATION_SCOPE,
      command: 'npm run evidence:verify',
      script_path: 'scripts/verify_evidence.js',
      media_manifest_path: 'docs/evidence/media-integrity.json',
      network_required: false,
      credential_required: false
    },
    tracked_paths: ['README.md'],
    limitations: ['Synthetic fixture only.']
  };
}

function completeMediaManifest() {
  return {
    schema_version: SCHEMA_VERSION,
    hash_algorithm: 'sha256',
    classification_vocabulary: [...CLASSIFICATION_VOCABULARY],
    integrity_scope: {
      proves: ['identity'],
      does_not_prove: ['authenticity']
    },
    inspection: { ...EXPECTED_MEDIA_INSPECTION },
    assets: [{
      path: 'docs/assets/demo.mp4',
      associated_flow: 'synthetic',
      evidence_role: 'synthetic primary demo',
      status: 'live_verified',
      file_type: 'mp4',
      size_bytes: 32,
      sha256: '0'.repeat(64),
      dimensions: null,
      duration_seconds: 1,
      classification: 'primary'
    }]
  };
}

async function temporaryDirectory(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'hy3-evidence-test-'));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return directory;
}

function syntheticPng(width = 2, height = 3) {
  const buffer = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(buffer, 0);
  buffer.write('IHDR', 12, 'ascii');
  buffer.writeUInt32BE(width, 16);
  buffer.writeUInt32BE(height, 20);
  return buffer;
}

function syntheticMp4(durationSeconds = 2) {
  const buffer = Buffer.alloc(36);
  buffer.writeUInt32BE(36, 0);
  buffer.write('moov', 4, 'ascii');
  buffer.writeUInt32BE(28, 8);
  buffer.write('mvhd', 12, 'ascii');
  buffer.writeUInt32BE(1000, 28);
  buffer.writeUInt32BE(durationSeconds * 1000, 32);
  return buffer;
}

function pngAsset(buffer, overrides = {}) {
  return {
    path: 'asset.png',
    associated_flow: 'synthetic',
    evidence_role: 'synthetic image',
    status: 'offline_verified',
    file_type: 'png',
    size_bytes: buffer.length,
    sha256: createHash('sha256').update(buffer).digest('hex'),
    dimensions: { width: 2, height: 3 },
    duration_seconds: null,
    classification: 'primary',
    ...overrides
  };
}

function mp4Asset(buffer, overrides = {}) {
  return {
    path: 'asset.mp4',
    associated_flow: 'synthetic',
    evidence_role: 'synthetic video',
    status: 'offline_verified',
    file_type: 'mp4',
    size_bytes: buffer.length,
    sha256: createHash('sha256').update(buffer).digest('hex'),
    dimensions: null,
    duration_seconds: 2,
    classification: 'primary',
    ...overrides
  };
}

function markdownAsset(buffer, overrides = {}) {
  return {
    path: 'asset.md',
    associated_flow: 'synthetic',
    evidence_role: 'synthetic text evidence',
    status: 'offline_verified',
    file_type: 'markdown',
    size_bytes: buffer.length,
    sha256: createHash('sha256').update(buffer).digest('hex'),
    dimensions: null,
    duration_seconds: null,
    classification: 'primary',
    ...overrides
  };
}

function checkoutPolicyMediaManifest() {
  return {
    assets: [
      { path: 'docs/evidence/report.md', file_type: 'markdown' },
      { path: 'docs/evidence/report.json', file_type: 'json' }
    ]
  };
}

async function writeGitAttributes(root, contents = CANONICAL_GIT_ATTRIBUTES) {
  await fs.writeFile(path.join(root, GIT_ATTRIBUTES_PATH), contents, 'utf8');
}

function completeLiveReportDocument(manifest = completeEvidenceManifest()) {
  const live = manifest.evidence.live_report;
  return {
    formatVersion: manifest.evidence.structured_output_sample.format_version,
    result: {},
    provenance: {
      tool: {
        name: 'Synthetic reviewer',
        version: live.tool_version
      },
      mode: live.mode,
      model: live.model,
      providerHost: 'example.test',
      streaming: true,
      generatedAt: '2026-01-01T00:00:00.000Z',
      inputs: {
        specification: { sha256: SPECIFICATION_HASH },
        diff: { sha256: DIFF_HASH }
      },
      provider: {
        finishReason: 'stop'
      },
      validation: {
        schema: 'passed',
        evidence: 'passed'
      },
      outputFormatVersion: '1.0'
    }
  };
}

function completePackageDocument(manifest = completeEvidenceManifest(), overrides = {}) {
  return {
    name: manifest.repository.name,
    version: manifest.repository.package_version,
    repository: {
      url: `git+${manifest.repository.url}.git`
    },
    engines: {
      node: manifest.repository.node_support
    },
    scripts: {
      'evidence:verify': 'node scripts/verify_evidence.js',
      'package:smoke': 'node scripts/package_smoke.js'
    },
    ...overrides
  };
}

function completeExecutionRecord() {
  return [
    '| Field | Value |',
    '| --- | --- |',
    '| Provider host | `example.test` |',
    '| Selected model | `hy3` |',
    '| Mode / transport | Live / SSE streaming |',
    '| Generated | `2026-01-01T00:00:00.000Z` |',
    '| Finish reason | `stop` |',
    '| Schema validation | Passed |',
    '| Evidence validation | Passed |',
    `| Specification SHA-256 | \`${SPECIFICATION_HASH}\` |`,
    `| Diff SHA-256 | \`${DIFF_HASH}\` |`,
    ''
  ].join('\n');
}

async function writeLiveReportFixture(t) {
  const root = await temporaryDirectory(t);
  const manifest = completeEvidenceManifest();
  await fs.mkdir(path.join(root, 'docs', 'evidence'), { recursive: true });
  await fs.writeFile(
    path.join(root, ...manifest.evidence.live_report.json_path.split('/')),
    JSON.stringify(completeLiveReportDocument(manifest)),
    'utf8'
  );
  await fs.writeFile(
    path.join(root, ...manifest.evidence.live_report.record_path.split('/')),
    completeExecutionRecord(),
    'utf8'
  );
  return { root, manifest };
}

async function liveReportErrors(t, mutate) {
  const { root, manifest } = await writeLiveReportFixture(t);
  mutate(manifest);
  const errors = [];
  await verifyLiveReport(root, manifest, errors);
  return errors;
}

test('valid complete synthetic manifests pass schema validation', () => {
  assert.deepEqual(validateEvidenceManifest(completeEvidenceManifest(), {
    requireProductionInventory: false
  }), []);
  assert.deepEqual(validateMediaManifest(completeMediaManifest(), {
    requireProductionInventory: false
  }), []);
});

test('current package 1.2.0 and retained Live-report tool 1.1.0 are independently valid', async (t) => {
  const { root, manifest } = await writeLiveReportFixture(t);
  await fs.writeFile(
    path.join(root, 'package.json'),
    JSON.stringify(completePackageDocument(manifest)),
    'utf8'
  );
  const errors = [];
  await verifyPackageFacts(root, manifest, errors);
  await verifyLiveReport(root, manifest, errors);
  assert.deepEqual(errors, []);
});

test('malformed manifest JSON produces a precise diagnostic', async (t) => {
  const root = await temporaryDirectory(t);
  await fs.mkdir(path.join(root, 'docs', 'evidence'), { recursive: true });
  await fs.writeFile(path.join(root, 'docs', 'evidence', 'evidence-manifest.json'), '{bad', 'utf8');
  await fs.writeFile(path.join(root, 'docs', 'evidence', 'media-integrity.json'), '{}', 'utf8');
  const result = await verifyEvidence({ root, requireProductionInventory: false });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((error) =>
    error.file === 'docs/evidence/evidence-manifest.json' && /malformed JSON/.test(error.message)
  ));
});

test('missing .gitattributes fails the repository checkout policy check clearly', async (t) => {
  const root = await temporaryDirectory(t);
  const errors = [];
  await verifyGitAttributes(root, checkoutPolicyMediaManifest(), errors);
  assert.ok(errors.some((error) =>
    error.file === GIT_ATTRIBUTES_PATH &&
    error.field === '$' &&
    /required repository checkout policy file does not exist/.test(error.message)
  ));
});

test('removing eol=lf weakens the repository checkout policy and fails', async (t) => {
  const root = await temporaryDirectory(t);
  await writeGitAttributes(root, CANONICAL_GIT_ATTRIBUTES.replace(' eol=lf', ''));
  const errors = [];
  await verifyGitAttributes(root, checkoutPolicyMediaManifest(), errors);
  assert.ok(errors.some((error) =>
    error.file === GIT_ATTRIBUTES_PATH &&
    /text checkout must be pinned/.test(error.message)
  ));
  assert.ok(errors.some((error) =>
    error.field === 'docs/evidence/report.md' &&
    /eol=lf/.test(error.message)
  ));
  assert.ok(errors.some((error) =>
    error.field === 'docs/evidence/report.json' &&
    /eol=lf/.test(error.message)
  ));
});

test('later attribute rules cannot weaken integrity-protected text checkout', async (t) => {
  const root = await temporaryDirectory(t);
  await writeGitAttributes(
    root,
    `${CANONICAL_GIT_ATTRIBUTES}docs/evidence/*.md eol=crlf\n*.json -text\n`
  );
  const errors = [];
  await verifyGitAttributes(root, checkoutPolicyMediaManifest(), errors);
  assert.ok(errors.some((error) =>
    error.field === 'docs/evidence/report.md' &&
    /found text="auto", eol="crlf"/.test(error.message)
  ));
  assert.ok(errors.some((error) =>
    error.field === 'docs/evidence/report.json' &&
    /found text=unset, eol="lf"/.test(error.message)
  ));
});

test('all required binary extensions remain excluded from text conversion', async (t) => {
  const root = await temporaryDirectory(t);
  await writeGitAttributes(root);
  const passingErrors = [];
  await verifyGitAttributes(root, checkoutPolicyMediaManifest(), passingErrors);
  assert.deepEqual(passingErrors, []);

  for (const extension of ['png', 'jpg', 'jpeg', 'gif', 'webp', 'mp4', 'pdf']) {
    const weakened = CANONICAL_GIT_ATTRIBUTES.replace(`*.${extension} binary\n`, '');
    await writeGitAttributes(root, weakened);
    const errors = [];
    await verifyGitAttributes(root, checkoutPolicyMediaManifest(), errors);
    assert.ok(errors.some((error) =>
      error.field === `*.${extension}` &&
      /must disable text conversion/.test(error.message)
    ), extension);
  }

  await writeGitAttributes(root, `${CANONICAL_GIT_ATTRIBUTES}*.png text\n`);
  const overriddenErrors = [];
  await verifyGitAttributes(root, checkoutPolicyMediaManifest(), overriddenErrors);
  assert.ok(overriddenErrors.some((error) =>
    error.field === '*.png' &&
    /must disable text conversion/.test(error.message)
  ));
});

test('unsupported schema versions fail closed', () => {
  const manifest = completeEvidenceManifest();
  manifest.schema_version = '2.0.0';
  assert.ok(validateEvidenceManifest(manifest, {
    requireProductionInventory: false
  }).some((error) => error.field === '$.schema_version' && /unsupported/.test(error.message)));
});

test('duplicate record IDs are rejected', () => {
  const manifest = completeEvidenceManifest();
  manifest.product.forms.push(structuredClone(manifest.product.forms[0]));
  assert.ok(validateEvidenceManifest(manifest, {
    requireProductionInventory: false
  }).some((error) => /duplicate id/.test(error.message)));
});

test('invalid evidence statuses are rejected', () => {
  const manifest = completeEvidenceManifest();
  manifest.evidence.tests.status = 'probably_verified';
  assert.ok(validateEvidenceManifest(manifest, {
    requireProductionInventory: false
  }).some((error) => error.field === '$.evidence.tests.status'));

  const relabelledLiveEvidence = completeEvidenceManifest();
  relabelledLiveEvidence.evidence.primary_demo.status = 'offline_verified';
  relabelledLiveEvidence.evidence.live_report.status = 'offline_verified';
  relabelledLiveEvidence.evidence.structured_output_sample.status = 'offline_verified';
  relabelledLiveEvidence.product.modes[0].status = 'offline_verified';
  relabelledLiveEvidence.product.endpoints[0].status = 'offline_verified';
  const relabelErrors = validateEvidenceManifest(relabelledLiveEvidence, {
    requireProductionInventory: false
  });
  assert.ok(relabelErrors.some((error) =>
    error.field === '$.evidence.live_report.status' &&
    /must remain live_verified/.test(error.message)
  ));
  assert.ok(relabelErrors.some((error) =>
    error.field === '$.evidence.primary_demo.status' &&
    /must remain live_verified/.test(error.message)
  ));
});

test('missing required metadata is reported with its JSON field', () => {
  const manifest = completeEvidenceManifest();
  delete manifest.repository.node_support;
  assert.ok(validateEvidenceManifest(manifest, {
    requireProductionInventory: false
  }).some((error) => error.field === '$.repository.node_support'));

  for (const invalidValue of [undefined, '', '   ', 1.1]) {
    const invalidToolVersion = completeEvidenceManifest();
    invalidToolVersion.evidence.live_report.tool_version = invalidValue;
    assert.ok(validateEvidenceManifest(invalidToolVersion, {
      requireProductionInventory: false
    }).some((error) =>
      error.field === '$.evidence.live_report.tool_version' &&
      /non-empty string/.test(error.message)
    ));
  }
});

test('path traversal and absolute external paths are rejected', () => {
  const traversal = completeEvidenceManifest();
  traversal.tracked_paths = ['../outside.json'];
  assert.ok(validateEvidenceManifest(traversal, {
    requireProductionInventory: false
  }).some((error) => /traversal/.test(error.message)));

  const absolute = completeEvidenceManifest();
  absolute.verification.script_path = 'C:/external/verify.js';
  assert.ok(validateEvidenceManifest(absolute, {
    requireProductionInventory: false
  }).some((error) => /absolute path/.test(error.message)));
});

test('documented-only endpoint variants cannot be mislabeled as Live verified', () => {
  const manifest = completeEvidenceManifest();
  manifest.product.endpoints[0].executed = false;
  manifest.product.endpoints[0].status = 'live_verified';
  assert.ok(validateEvidenceManifest(manifest, {
    requireProductionInventory: false
  }).some((error) => /live_verified requires executed: true/.test(error.message)));
});

test('executed true cannot be combined with documented_not_executed', () => {
  for (const recordType of ['mode', 'endpoint', 'evidence']) {
    const manifest = completeEvidenceManifest();
    const record = recordType === 'mode'
      ? manifest.product.modes[0]
      : recordType === 'endpoint'
        ? manifest.product.endpoints[0]
        : manifest.evidence.tests;
    const fieldPrefix = recordType === 'evidence'
      ? '$.evidence.tests'
      : `$.product.${recordType === 'mode' ? 'modes' : 'endpoints'}`;
    record.executed = true;
    record.status = 'documented_not_executed';
    assert.ok(validateEvidenceManifest(manifest, {
      requireProductionInventory: false
    }).some((error) =>
      error.field.includes(fieldPrefix) &&
      /documented_not_executed requires executed: false/.test(error.message)
    ));
  }
});

test('executed false cannot be combined with a verified status', () => {
  for (const [status, recordType] of [
    ['live_verified', 'mode'],
    ['offline_verified', 'endpoint'],
    ['offline_verified', 'evidence']
  ]) {
    const manifest = completeEvidenceManifest();
    const record = recordType === 'mode'
      ? manifest.product.modes[0]
      : recordType === 'endpoint'
        ? manifest.product.endpoints[0]
        : manifest.evidence.tests;
    const fieldPrefix = recordType === 'evidence'
      ? '$.evidence.tests'
      : `$.product.${recordType === 'mode' ? 'modes' : 'endpoints'}`;
    record.executed = false;
    record.status = status;
    assert.ok(validateEvidenceManifest(manifest, {
      requireProductionInventory: false
    }).some((error) =>
      error.field.includes(fieldPrefix) &&
      new RegExp(`${status} requires executed: true`).test(error.message)
    ));
  }
});

test('invalid or excessive primary demo duration metadata is rejected', () => {
  const invalid = completeEvidenceManifest();
  invalid.evidence.primary_demo.duration_seconds = 0;
  assert.ok(validateEvidenceManifest(invalid, {
    requireProductionInventory: false
  }).some((error) => /positive number/.test(error.message)));

  const excessive = completeEvidenceManifest();
  excessive.evidence.primary_demo.duration_seconds = 60.001;
  assert.ok(validateEvidenceManifest(excessive, {
    requireProductionInventory: false
  }).some((error) => /must not exceed/.test(error.message)));
});

test('primary demo classification and declared duration drift are rejected across manifests', () => {
  const evidenceManifest = completeEvidenceManifest();
  const mediaManifest = completeMediaManifest();
  evidenceManifest.evidence.primary_demo.classification = 'secondary';
  const errors = [];
  verifyManifestMediaConsistency(evidenceManifest, mediaManifest, errors);
  assert.ok(errors.some((error) =>
    error.field.includes('classification') &&
    /does not match the evidence manifest classification/.test(error.message)
  ));

  const durationManifest = completeEvidenceManifest();
  durationManifest.evidence.primary_demo.duration_seconds = 1.0004;
  const durationErrors = [];
  verifyManifestMediaConsistency(
    durationManifest,
    completeMediaManifest(),
    durationErrors
  );
  assert.ok(durationErrors.some((error) =>
    /duration does not match the evidence manifest/.test(error.message)
  ));
});

test('empty integrity-scope declarations are rejected', () => {
  for (const field of ['proves', 'does_not_prove']) {
    const manifest = completeMediaManifest();
    manifest.integrity_scope[field] = [];
    assert.ok(validateMediaManifest(manifest, {
      requireProductionInventory: false
    }).some((error) => error.field === `$.integrity_scope.${field}`));
  }
});

test('invalid media-inspection and extension/type declarations are rejected', () => {
  const manifest = completeMediaManifest();
  manifest.inspection.video_duration = 'trusted from prose';
  assert.ok(validateMediaManifest(manifest, {
    requireProductionInventory: false
  }).some((error) =>
    error.field === '$.inspection.video_duration' &&
    /must equal/.test(error.message)
  ));

  const contradictoryInspection = completeMediaManifest();
  contradictoryInspection.inspection.manual_visual_review_completed = true;
  assert.ok(validateMediaManifest(contradictoryInspection, {
    requireProductionInventory: false
  }).some((error) =>
    error.field === '$.inspection' &&
    /must contain exactly/.test(error.message)
  ));

  const typeDrift = completeMediaManifest();
  typeDrift.assets[0].file_type = 'markdown';
  assert.ok(validateMediaManifest(typeDrift, {
    requireProductionInventory: false
  }).some((error) =>
    error.field === '$.assets[0].file_type' &&
    /must be "mp4" for \.mp4 assets/.test(error.message)
  ));
});

test('wrong provider host in the evidence manifest is rejected', async (t) => {
  const errors = await liveReportErrors(t, (manifest) => {
    manifest.evidence.live_report.provider_host = 'wrong.example.test';
  });
  assert.ok(errors.some((error) =>
    error.field === '$.provenance.providerHost' &&
    /provider_host/.test(error.message)
  ));
});

test('schema-validation status drift from the Live report is rejected', async (t) => {
  const errors = await liveReportErrors(t, (manifest) => {
    manifest.evidence.live_report.schema_validation = 'failed';
  });
  assert.ok(errors.some((error) =>
    error.field === '$.provenance.validation.schema' &&
    /schema_validation/.test(error.message)
  ));
});

test('evidence-validation status drift from the Live report is rejected', async (t) => {
  const errors = await liveReportErrors(t, (manifest) => {
    manifest.evidence.live_report.evidence_validation = 'failed';
  });
  assert.ok(errors.some((error) =>
    error.field === '$.provenance.validation.evidence' &&
    /evidence_validation/.test(error.message)
  ));
});

test('model and mode drift from the Live report are rejected', async (t) => {
  await t.test('model', async () => {
    const errors = await liveReportErrors(t, (manifest) => {
      manifest.evidence.live_report.model = 'different-model';
    });
    assert.ok(errors.some((error) =>
      error.field === '$.provenance.model' &&
      /live_report.model/.test(error.message)
    ));
  });
  await t.test('mode', async () => {
    const errors = await liveReportErrors(t, (manifest) => {
      manifest.evidence.live_report.mode = 'offline_fake';
    });
    assert.ok(errors.some((error) =>
      error.field === '$.provenance.mode' &&
      /live_report.mode/.test(error.message)
    ));
  });
});

test('invalid and inconsistent generated timestamps are rejected', async (t) => {
  await t.test('invalid canonical form', () => {
    const manifest = completeEvidenceManifest();
    manifest.evidence.live_report.generated_at = '2026-01-01 00:00:00Z';
    assert.ok(validateEvidenceManifest(manifest, {
      requireProductionInventory: false
    }).some((error) =>
      error.field === '$.evidence.live_report.generated_at' &&
      /canonical UTC ISO-8601/.test(error.message)
    ));
  });
  await t.test('inconsistent with report', async () => {
    const errors = await liveReportErrors(t, (manifest) => {
      manifest.evidence.live_report.generated_at = '2026-01-02T00:00:00.000Z';
    });
    assert.ok(errors.some((error) =>
      error.field === '$.provenance.generatedAt' &&
      /generated_at/.test(error.message)
    ));
  });
});

test('structured-output format drift is rejected', async (t) => {
  const errors = await liveReportErrors(t, (manifest) => {
    manifest.evidence.structured_output_sample.format_version = '2.0';
  });
  assert.ok(errors.some((error) =>
    ['$.formatVersion', '$.provenance.outputFormatVersion'].includes(error.field) &&
    /structured_output_sample.format_version/.test(error.message)
  ));
});

test('input-hash drift from the Live report is rejected', async (t) => {
  const errors = await liveReportErrors(t, (manifest) => {
    manifest.evidence.live_report.inputs.diff.sha256 = 'c'.repeat(64);
  });
  assert.ok(errors.some((error) =>
    error.field === '$.provenance.inputs.diff.sha256' &&
    /does not match evidence manifest/.test(error.message)
  ));
});

test('captured Live-report tool-version drift is rejected', async (t) => {
  const errors = await liveReportErrors(t, (manifest) => {
    manifest.evidence.live_report.tool_version = '1.2.0';
  });
  assert.ok(errors.some((error) =>
    error.field === '$.provenance.tool.version' &&
    /evidence\.live_report\.tool_version/.test(error.message) &&
    /manifest claims "1\.2\.0", report contains "1\.1\.0"/.test(error.message)
  ));
});

test('retained Live evidence remains byte-for-byte historical version 1.1.0', async () => {
  const root = path.resolve(__dirname, '..');
  for (const [relativePath, expectedHash] of Object.entries(RETAINED_LIVE_EVIDENCE_HASHES)) {
    const bytes = await fs.readFile(path.join(root, ...relativePath.split('/')));
    assert.equal(
      createHash('sha256').update(bytes).digest('hex'),
      expectedHash,
      `${relativePath} must remain unchanged`
    );
  }
  const report = JSON.parse(await fs.readFile(
    path.join(root, 'docs', 'evidence', 'live-report-2026-07-22.json'),
    'utf8'
  ));
  assert.equal(report.provenance.tool.version, '1.1.0');
});

test('canonical sample report bytes match the committed-blob integrity record', async () => {
  const root = path.resolve(__dirname, '..');
  const relativePath = 'docs/examples/sample-pr-readiness-report.md';
  const bytes = await fs.readFile(path.join(root, ...relativePath.split('/')));
  const committedBytes = execFileSync('git', ['show', `HEAD:${relativePath}`], {
    cwd: root,
    encoding: null,
    maxBuffer: 1024 * 1024,
    windowsHide: true
  });
  const mediaManifest = JSON.parse(await fs.readFile(
    path.join(root, 'docs', 'evidence', 'media-integrity.json'),
    'utf8'
  ));
  const asset = mediaManifest.assets.find((item) => item.path === relativePath);
  assert.ok(asset, `${relativePath} must remain in the media-integrity inventory`);
  assert.deepEqual(bytes, committedBytes);
  assert.equal(committedBytes.length, CANONICAL_SAMPLE_REPORT.size_bytes);
  assert.equal(
    createHash('sha256').update(committedBytes).digest('hex'),
    CANONICAL_SAMPLE_REPORT.sha256
  );
  assert.equal(asset.size_bytes, CANONICAL_SAMPLE_REPORT.size_bytes);
  assert.equal(asset.sha256, CANONICAL_SAMPLE_REPORT.sha256);
});

test('machine-readable report and primary-demo relationships must agree', () => {
  const manifest = completeEvidenceManifest();
  manifest.evidence.live_report.relationship_to_primary_demo = 'same_run';
  assert.ok(validateEvidenceManifest(manifest, {
    requireProductionInventory: false
  }).some((error) =>
    error.field === '$.evidence.live_report.relationship_to_primary_demo'
  ));
});

test('secret-like values and encoded private paths are rejected', async (t) => {
  const errors = [];
  validateTextSafety({
    token: 'sk-synthetic-secret-value',
    path: 'C:\\Users\\private-user\\evidence.json'
  }, 'fixture.json', errors);
  assert.ok(errors.some((error) => /secret-like/.test(error.message)));
  assert.ok(errors.some((error) => /private local path/.test(error.message)));

  const root = await temporaryDirectory(t);
  const serialized = Buffer.from(
    JSON.stringify({
      windows: 'C:\\Users\\alice\\private.txt',
      posix: '/home/alice/private.txt'
    }).replace(/\//g, '\\/'),
    'utf8'
  );
  await fs.writeFile(path.join(root, 'privacy.json'), serialized);
  const decodedErrors = [];
  await verifyMediaAssets(root, {
    assets: [{
      path: 'privacy.json',
      associated_flow: 'synthetic',
      evidence_role: 'escaped privacy fixture',
      status: 'offline_verified',
      file_type: 'json',
      size_bytes: serialized.length,
      sha256: createHash('sha256').update(serialized).digest('hex'),
      dimensions: null,
      duration_seconds: null,
      classification: 'primary'
    }]
  }, { errors: decodedErrors, warnings: [] });
  assert.ok(decodedErrors.filter((error) =>
    /private local path/.test(error.message)
  ).length >= 2);
});

test('missing repository-only media produces path-specific package-scope guidance', async (t) => {
  const root = await temporaryDirectory(t);
  const buffer = syntheticPng();
  const errors = [];
  await verifyMediaAssets(root, {
    assets: [pngAsset(buffer, {
      path: 'docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4'
    })]
  }, { errors, warnings: [] });
  assert.ok(errors.some((error) =>
    error.field === '$.assets[0].path' &&
    /missing/.test(error.message) &&
    /repository_checkout/.test(error.message) &&
    /npm package intentionally omits/.test(error.message)
  ));
});

test('Windows-style CRLF bytes produce an exact SHA mismatch without normalization', async (t) => {
  const root = await temporaryDirectory(t);
  const lfBytes = Buffer.from('# Evidence\n\nCanonical line.\n', 'utf8');
  const crlfBytes = Buffer.from('# Evidence\r\n\r\nCanonical line.\r\n', 'utf8');
  await fs.writeFile(path.join(root, 'asset.md'), crlfBytes);
  const errors = [];
  await verifyMediaAssets(root, {
    assets: [markdownAsset(lfBytes)]
  }, { errors, warnings: [] });
  const observedHash = createHash('sha256').update(crlfBytes).digest('hex');
  assert.ok(errors.some((error) =>
    error.field === '$.assets[0].size_bytes' &&
    new RegExp(`expected ${lfBytes.length}, found ${crlfBytes.length}`).test(error.message)
  ));
  assert.ok(errors.some((error) =>
    error.field === '$.assets[0].sha256' &&
    error.message.includes(`found ${observedHash}`)
  ));
});

test('canonical LF evidence bytes pass exact size and SHA verification', async (t) => {
  const root = await temporaryDirectory(t);
  const lfBytes = Buffer.from('# Evidence\n\nCanonical line.\n', 'utf8');
  await fs.writeFile(path.join(root, 'asset.md'), lfBytes);
  const errors = [];
  await verifyMediaAssets(root, {
    assets: [markdownAsset(lfBytes)]
  }, { errors, warnings: [] });
  assert.deepEqual(errors, []);
});

test('SHA-256 mismatches are detected from actual fixture bytes', async (t) => {
  const root = await temporaryDirectory(t);
  const buffer = syntheticPng();
  await fs.writeFile(path.join(root, 'asset.png'), buffer);
  const errors = [];
  await verifyMediaAssets(root, {
    assets: [pngAsset(buffer, { sha256: 'f'.repeat(64) })]
  }, { errors, warnings: [] });
  assert.ok(errors.some((error) => error.field === '$.assets[0].sha256' && /mismatch/.test(error.message)));
});

test('file-size mismatches are detected from actual fixture bytes', async (t) => {
  const root = await temporaryDirectory(t);
  const buffer = syntheticPng();
  await fs.writeFile(path.join(root, 'asset.png'), buffer);
  const errors = [];
  await verifyMediaAssets(root, {
    assets: [pngAsset(buffer, { size_bytes: buffer.length + 1 })]
  }, { errors, warnings: [] });
  assert.ok(errors.some((error) =>
    error.field === '$.assets[0].size_bytes' &&
    new RegExp(`expected ${buffer.length + 1}, found ${buffer.length}`).test(error.message)
  ));
});

test('image dimension mismatches are detected without external tooling', async (t) => {
  const root = await temporaryDirectory(t);
  const buffer = syntheticPng();
  await fs.writeFile(path.join(root, 'asset.png'), buffer);
  const errors = [];
  await verifyMediaAssets(root, {
    assets: [pngAsset(buffer, { dimensions: { width: 99, height: 3 } })]
  }, { errors, warnings: [] });
  assert.ok(errors.some((error) => error.field === '$.assets[0].dimensions'));
});

test('MP4-duration mismatches are detected without external tooling', async (t) => {
  const root = await temporaryDirectory(t);
  const buffer = syntheticMp4(2);
  await fs.writeFile(path.join(root, 'asset.mp4'), buffer);
  const errors = [];
  await verifyMediaAssets(root, {
    assets: [mp4Asset(buffer, { duration_seconds: 1 })]
  }, { errors, warnings: [] });
  assert.ok(errors.some((error) =>
    error.field === '$.assets[0].duration_seconds' &&
    /expected 1, found 2/.test(error.message)
  ));

  const subtleErrors = [];
  await verifyMediaAssets(root, {
    assets: [mp4Asset(buffer, { duration_seconds: 2.0004 })]
  }, { errors: subtleErrors, warnings: [] });
  assert.ok(subtleErrors.some((error) =>
    error.field === '$.assets[0].duration_seconds' &&
    /expected 2.0004, found 2/.test(error.message)
  ));
});

test('media paths resolving outside the repository through a symlink are rejected', async (t) => {
  const sandbox = await temporaryDirectory(t);
  const root = path.join(sandbox, 'repository');
  const outside = path.join(sandbox, 'outside');
  const linkedAssets = path.join(root, 'linked-assets');
  await fs.mkdir(root);
  await fs.mkdir(outside);
  const buffer = syntheticPng();
  await fs.writeFile(path.join(outside, 'asset.png'), buffer);
  await fs.symlink(
    outside,
    linkedAssets,
    process.platform === 'win32' ? 'junction' : 'dir'
  );

  const errors = [];
  await verifyMediaAssets(root, {
    assets: [pngAsset(buffer, { path: 'linked-assets/asset.png' })]
  }, { errors, warnings: [] });
  assert.ok(errors.some((error) =>
    error.field === '$.assets[0].path' &&
    /resolves outside the repository/.test(error.message)
  ));
});

test('missing reviewer documentation references are diagnosed', async (t) => {
  const root = await temporaryDirectory(t);
  await fs.mkdir(path.join(root, 'docs'), { recursive: true });
  await fs.writeFile(path.join(root, 'README.md'), '# Synthetic\n', 'utf8');
  await fs.writeFile(path.join(root, 'docs', 'RELEASE_READINESS.md'), '# Synthetic\n', 'utf8');
  const errors = [];
  await verifyDocumentation(root, completeEvidenceManifest(), errors);
  assert.ok(errors.some((error) =>
    error.file === 'README.md' && /missing required reviewer reference/.test(error.message)
  ));
});

test('package name drift is rejected', async (t) => {
  const root = await temporaryDirectory(t);
  const manifest = completeEvidenceManifest();
  await fs.writeFile(
    path.join(root, 'package.json'),
    JSON.stringify(completePackageDocument(manifest, {
      name: 'different-package-name'
    })),
    'utf8'
  );
  const errors = [];
  await verifyPackageFacts(root, manifest, errors);
  assert.ok(errors.some((error) =>
    error.field === '$.repository.name' &&
    /does not match package.json name/.test(error.message)
  ));
});

test('current repository package-version drift from package.json is rejected', async (t) => {
  const root = await temporaryDirectory(t);
  const manifest = completeEvidenceManifest();
  await fs.writeFile(
    path.join(root, 'package.json'),
    JSON.stringify(completePackageDocument(manifest, {
      version: '1.1.0'
    })),
    'utf8'
  );
  const errors = [];
  await verifyPackageFacts(root, manifest, errors);
  assert.ok(errors.some((error) =>
    error.field === '$.repository.package_version' &&
    /does not match package\.json version 1\.1\.0/.test(error.message)
  ));
});

test('a required CI command appearing only in comments or unrelated prose is rejected', async (t) => {
  const root = await temporaryDirectory(t);
  const manifest = completeEvidenceManifest();
  await fs.mkdir(path.join(root, '.github', 'workflows'), { recursive: true });
  const workflow = [
    'name: Synthetic CI',
    'description: |',
    '  run: npm test',
    'x-prose:',
    '  run: npm test',
    'jobs:',
    '  test:',
    '    runs-on: ubuntu-latest',
    '    strategy:',
    '      matrix:',
    '        node-version: [18.x]',
    '    steps:',
    '      - run: npm ci',
    '      - run: npm run lint',
    '      - run: npm run docs:check',
    '      - run: npm run build:browser',
    '      - run: npm run evidence:verify',
    '      - run: npm pack --dry-run',
    '      - run: npm run package:smoke',
    '      - name: npm test inside an unrelated block scalar',
    '        env:',
    '          DESCRIPTION: |',
    '            run: npm test',
    '        run: echo "still not the test command"',
    '      - name: npm test appears in unrelated prose',
    '        run: echo "npm test"',
    '      # - run: npm test',
    '      - run: npm run eval:offline',
    ''
  ].join('\n');
  await fs.writeFile(
    path.join(root, '.github', 'workflows', 'ci.yml'),
    workflow,
    'utf8'
  );
  const errors = [];
  await verifyCiConfiguration(root, manifest, errors);
  assert.ok(errors.some((error) =>
    /missing deterministic command npm test/.test(error.message)
  ));
});

test('optional media-inspection tooling may be unavailable without failing standard checks', async (t) => {
  const root = await temporaryDirectory(t);
  const buffer = syntheticPng();
  await fs.writeFile(path.join(root, 'asset.png'), buffer);
  const errors = [];
  const warnings = [];
  const unavailable = new Error('synthetic optional tool missing');
  unavailable.code = 'ENOENT';
  await verifyMediaAssets(root, { assets: [pngAsset(buffer)] }, {
    errors,
    warnings,
    optionalMediaInspector: async () => { throw unavailable; }
  });
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0].message, /optional media inspector unavailable/);
});
