'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  isGeneratedArchivePath,
  rejectForbiddenFiles
} = require('../scripts/package_smoke');

test('package smoke rejects common generated archive suffixes', () => {
  const generatedArchives = [
    'review.zip',
    'review.ZIP',
    'review.tgz',
    'review.tar',
    'review.tar.gz',
    'review.7z',
    'review.rar'
  ];

  for (const filename of generatedArchives) {
    assert.equal(isGeneratedArchivePath(filename), true, filename);
    assert.throws(
      () => rejectForbiddenFiles(new Set([filename])),
      /forbidden local\/generated file/,
      filename
    );
  }

  const runtimeFile = 'lib/review_engine.js';
  assert.equal(isGeneratedArchivePath(runtimeFile), false);
  assert.doesNotThrow(() => rejectForbiddenFiles(new Set([runtimeFile])));
});
