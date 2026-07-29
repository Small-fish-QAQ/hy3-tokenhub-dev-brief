#!/usr/bin/env node
'use strict';

const { formatDiagnostics, verifyEvidence } = require('../lib/evidence_manifest');

verifyEvidence()
  .then((result) => {
    const output = formatDiagnostics(result);
    (result.ok ? process.stdout : process.stderr).write(output);
    if (!result.ok) process.exitCode = 1;
  })
  .catch((error) => {
    process.stderr.write(`Evidence verification failed safely: ${error?.message || String(error)}\n`);
    process.exitCode = 1;
  });
