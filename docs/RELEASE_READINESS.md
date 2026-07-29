# Release readiness

No tag or GitHub Release has been created. This page prepares the current evidence-hardening work for a later human-approved release.

## Recommended release

- Semantic version: `v1.2.0`
- Title: `v1.2.0 — Auditable evidence and reviewer workflow`
- Supported Node.js: `>=18`
- Installation:

  ```powershell
  git clone https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer.git
  Set-Location hy3-tokenhub-spec-diff-reviewer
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

The current primary demonstration remains the [41.567-second Live / Hy3 staged-browser MP4](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/blob/main/docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4). The promoted current-engine CLI Live report is a separate bounded run, not the report downloaded in that browser video.

The planned repository release is `1.2.0`, while the retained current-engine CLI Live report was captured with tool version `1.1.0`. Evidence hardening did not re-execute or rewrite that Live run. Retaining its older capture version is expected and honest: `repository.package_version` describes the current package, while `evidence.live_report.tool_version` describes the tool that produced the retained report.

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

Release checks:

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

Current verified facts are 241/241 Node tests, 42/42 deterministic evaluation checks across six self-authored cases, and a packed-CLI smoke that verifies required runtime files while excluding local settings, credentials, and both repository-only MP4s. CI performs no Live provider call, credential-dependent check, Chrome automation, or coverage threshold.

## Integrity and limitations

SHA-256 proves file identity and detects missing or changed bytes. It does not prove that a screenshot or video represents a real provider call. The verifier runs offline and needs no TokenHub credential. Textual secret and private-path scanning performs no OCR and does not inspect PNG pixels, PNG ancillary chunks, MP4 frames, or MP4 container metadata for private data.

### Manual binary-media privacy gate

This manual visual privacy review is required before release and is not recorded as completed:

- [ ] Open every PNG at full size and inspect it for credentials, private paths, personal data, and unintended content.
- [ ] Play every MP4 from beginning to end and inspect every scene for the same privacy risks.
- [ ] Separately inspect or strip PNG ancillary chunks and MP4 container metadata; visual review alone cannot reveal hidden metadata.
- [ ] Record the reviewer and completion date in release evidence before claiming this gate passed.

Known limitations:

- retained Live evidence was not re-executed during evidence hardening;
- the Singapore endpoint remains documented but not executed here;
- local schema and citation checks do not prove semantic correctness;
- the current-engine CLI Live report and current browser video are separate runs;
- the npm package is not the complete repository evidence archive and cannot run the complete `repository_checkout` verification successfully;
- PNG pixels, PNG ancillary chunks, MP4 frames, and MP4 container metadata remain outside automated textual privacy scanning;
- the screenshot-producing Chrome smoke remains manual because it overwrites tracked captures; and
- no database, login, history service, autonomous coding loop, PR commenting, or cloud deployment is included.

## Later publication commands

Run the version command only when a human begins the later release preparation:

```powershell
npm version 1.2.0 --no-git-tag-version
```

Then update `docs/evidence/evidence-manifest.json` so `repository.package_version` is `1.2.0`, while preserving `evidence.live_report.tool_version` as `1.1.0`. The version-preparation commit must include `package.json`, the modified `package-lock.json`, and `docs/evidence/evidence-manifest.json`. Review that complete version diff before running:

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
git add package.json package-lock.json docs/evidence/evidence-manifest.json
git commit -m "chore: prepare v1.2.0"
git tag -a v1.2.0 -m "v1.2.0 — Auditable evidence and reviewer workflow"
git push origin main
git push origin v1.2.0
gh release create v1.2.0 --repo Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer --title "v1.2.0 — Auditable evidence and reviewer workflow" --notes "Adds versioned evidence and media-integrity manifests, deterministic offline verification, promoted sanitized Live report artifacts, a Fast Reviewer Path, and Ubuntu/Windows CI hardening. The existing CLI and loopback Web UI remain unchanged."
```

Those commands were documented only; none was run while preparing this page.
