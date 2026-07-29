# Release readiness and published record

[`v1.2.0 鈥?Auditable evidence and reviewer workflow`](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/releases/tag/v1.2.0) was published from commit [`605682066d1cca180c5e5c6842c0ba1fabede108`](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/commit/605682066d1cca180c5e5c6842c0ba1fabede108).

This page preserves the verification scope, release checklist, evidence boundaries, and package distinctions used for that release. The post-release README synchronization on `main` in commit [`a2782ee6826e445dcb92365961c5553e380fca9a`](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/commit/a2782ee6826e445dcb92365961c5553e380fca9a) changes documentation only; it does not alter the tagged runtime, package contents, or evidence artifacts.

## Published release

- Semantic version: `v1.2.0`
- Title: `v1.2.0 鈥?Auditable evidence and reviewer workflow`
- Release commit: `605682066d1cca180c5e5c6842c0ba1fabede108`
- Supported Node.js: `>=18`
- Successful release-commit CI: [run 30454249622](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/actions/runs/30454249622)
- Successful post-release documentation CI: [run 30470705412](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/actions/runs/30470705412)
- Exact-release installation:

  ```powershell
  git clone https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer.git
  Set-Location hy3-tokenhub-spec-diff-reviewer
  git checkout v1.2.0
  npm ci
  ```

## Release notes

This release keeps the existing review runtime intact and adds an auditable evidence layer:

- a versioned [evidence manifest](evidence/evidence-manifest.json) with explicit Live, Offline/Fake, configuration-only, documented-not-executed, not-applicable, and unknown states;
- a deterministic [media-integrity inventory](evidence/media-integrity.json) with file sizes, SHA-256 digests, PNG dimensions, and standard-library MP4 duration checks;
- a credential-free verifier with focused synthetic tests;
- the existing bounded current-engine Live [Markdown report](evidence/live-report-2026-07-22.md) and [structured JSON/provenance](evidence/live-report-2026-07-22.json), promoted byte-for-byte from the retained local bundle;
- explicit package exclusions for credentials, local tool settings, generated reports, caches, coverage, archives, and the two large MP4 evidence files, plus a package-content dry run and extracted packed-CLI smoke;
- a shorter Fast Reviewer Path; and
- deterministic CI on Ubuntu and Windows with Node 18.x and 24.x.

The current primary demonstration remains the [41.567-second Live / Hy3 staged-browser MP4](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/blob/main/docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4). The retained current-engine CLI Live report is a separate bounded run, not the report downloaded in that browser video.

The published repository release is `1.2.0`, while the retained current-engine CLI Live report was captured with tool version `1.1.0`. Evidence hardening did not re-execute or rewrite that Live run. Retaining its older capture version is expected and honest: `repository.package_version` describes the published package, while `evidence.live_report.tool_version` describes the tool that produced the retained report.

`npm run evidence:verify` has `repository_checkout` scope and verifies the complete evidence archive in a source checkout. The npm tarball is deliberately a smaller CLI/runtime distribution: it omits both large MP4 files and must not be described as containing the complete evidence archive. `npm run package:smoke` validates the actual packed inventory and extracted CLI independently.

## Commands

Report-oriented staged CLI:

```powershell
npm run review:staged -- --spec examples/spec.md --output reports/review.md
```

Interactive staged Web UI:

```powershell
npm run review:staged:web -- --spec examples/spec.md
```

Credential-free local Web UI:

```powershell
npm run serve
```

Release verification checks:

```powershell
npm ci
npm run lint
npm run docs:check
npm run build:browser
npm run evidence:verify
npm pack --dry-run
npm run package:smoke
npm test
npm run eval:offline
```

Verified release facts are **241/241 Node tests**, **42/42 deterministic evaluation checks across six self-authored cases**, and a packed-CLI smoke that verifies required runtime files while excluding local settings, credentials, and both repository-only MP4s. CI performs no Live provider call, credential-dependent check, Chrome automation, or coverage threshold.

## Integrity, privacy review, and limitations

SHA-256 proves file identity and detects missing or changed bytes. It does not prove that a screenshot or video represents a real provider call. The verifier runs offline and needs no TokenHub credential. Textual secret and private-path scanning performs no OCR and does not inspect PNG pixels, PNG ancillary chunks, MP4 frames, or MP4 container metadata for private data.

### Binary-media privacy boundary

- [x] The submitted PNG and MP4 assets were personally recorded or selected and visually reviewed by the author for visible credentials, private paths, personal data, and unintended content.
- [x] The current Live / Hy3 browser recording was reviewed specifically for visible API keys, usernames, absolute paths, browser-profile UI, and unrelated notifications; none is visible in the submitted recording.
- [x] The committed media files are bound to their recorded bytes and properties by the media-integrity inventory and offline verifier.
- [ ] No claim is made that automated textual scanning inspects image pixels, video frames, PNG ancillary chunks, or MP4 container metadata.
- [ ] No claim is made that file hashes or visual review independently prove provider-call authenticity or semantic correctness.

Known limitations:

- retained Live evidence was not re-executed during evidence hardening;
- the Singapore endpoint remains documented but not executed here;
- local schema and citation checks do not prove semantic correctness;
- the current-engine CLI Live report and current browser video are separate runs;
- the npm package is not the complete repository evidence archive and cannot run the complete `repository_checkout` verification successfully;
- PNG pixels, PNG ancillary chunks, MP4 frames, and MP4 container metadata remain outside automated textual privacy scanning;
- the screenshot-producing Chrome smoke remains manual because it overwrites tracked captures; and
- no database, login, history service, autonomous coding loop, PR commenting, or cloud deployment is included.

## Published version boundaries

The immutable release boundary is:

- Git tag and GitHub Release: `v1.2.0`
- Tagged commit: `605682066d1cca180c5e5c6842c0ba1fabede108`
- Package version and `repository.package_version`: `1.2.0`
- Retained CLI Live evidence producer: tool version `1.1.0`
- Primary current demo duration: `41.567` seconds
- Historical CLI demo duration: approximately `31` seconds

The later README-only commit `a2782ee6826e445dcb92365961c5553e380fca9a` intentionally remains outside the `v1.2.0` tag. Documentation-only synchronization does not require moving the tag, replacing release assets, or publishing `v1.2.1`.

## Historical publication procedure

The `v1.2.0` release already exists. The following command names are retained only as an auditable record of the publication path; they must not be rerun to move, replace, or recreate the existing tag and release:

    git tag -a v1.2.0 -m "v1.2.0 — Auditable evidence and reviewer workflow"
    git push origin main
    git push origin v1.2.0
    gh release create v1.2.0 --repo Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer

The submitted PNG and MP4 assets received manual visual privacy review by the author. That review is an author-attested process outside automated verification and is not recorded as completed by the verifier itself. Automated checks bind the committed files to their recorded bytes and properties but do not inspect image pixels or video frames and do not independently prove provider-call authenticity.
