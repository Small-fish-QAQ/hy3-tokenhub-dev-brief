# Codex + Hy3 Evidence-Grounded Spec Diff Reviewer

[![Release](https://img.shields.io/github/v/release/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer?display_name=tag&sort=semver)](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/releases/tag/v1.2.0)
[![CI](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/actions/runs/30454249622)
[![License: ISC](https://img.shields.io/badge/license-ISC-blue.svg)](LICENSE)


## Fast Reviewer Path

1. Inspect the versioned [evidence manifest](docs/evidence/evidence-manifest.json) and [media-integrity inventory](docs/evidence/media-integrity.json).
2. From the complete source checkout, run the credential-free verifier: `npm run evidence:verify`.
3. Watch the current [41.567-second Live / Hy3 staged-browser demo](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/blob/main/docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4).
4. Inspect the separate bounded retained CLI Live [Markdown report](docs/evidence/live-report-2026-07-22.md), [structured JSON/provenance](docs/evidence/live-report-2026-07-22.json), and [sanitized execution record](docs/evidence/live-verification-2026-07-22.md). This is a separate Live run, not the report downloaded in the browser video. It was captured with tool version `1.1.0`; evidence hardening did not re-execute or rewrite it, so retaining that older capture in the published [`v1.2.0` release](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/releases/tag/v1.2.0) is expected and honest.
5. Review the current **241/241 tests**, **42/42 deterministic evaluation checks across six fixtures**, and the successful [Ubuntu/Windows and Node 18.x/24.x CI run](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/actions/runs/30454249622) at the release commit.
6. Open the detailed workflow sections below only as needed; the published [`v1.2.0` release notes](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/releases/tag/v1.2.0) summarize the current release, while [release readiness](docs/RELEASE_READINESS.md) retains the detailed verification checklist.

The verifier has explicit `repository_checkout` scope: it checks the complete source repository evidence archive, including schemas, repository-relative paths with realpath containment, documentation references, report provenance, actual SHA-256 values and sizes, PNG dimensions, and MP4 durations without internet access or a TokenHub credential. The npm tarball is intentionally a small CLI/runtime distribution, not the complete evidence archive; it excludes both large MP4 files. `npm run package:smoke` separately packs the real tarball, checks its runtime inventory and those exclusions, extracts it, and executes the packed `hy3-review-staged --help` path.

Hashes prove file identity and change detection; they do not prove that recorded media depicts a real provider call. Secret and private-path scanning covers textual manifests, JSON, and Markdown only; it performs no OCR, PNG-pixel inspection, or MP4-frame inspection. The submitted PNG and MP4 assets were personally recorded or selected and visually reviewed by the author, with no credential visible in the submitted media. Automated media checks separately bind the committed files to their actual bytes and recorded image/video properties. PNG ancillary chunks and MP4 container metadata remain outside textual secret scanning, and none of these checks alone proves provider-call authenticity or semantic correctness.

**Does the staged implementation satisfy the written specification?**

Codex or another developer tool modifies code → a human chooses and stages the intended diff → the staged-browser workflow automatically loads the specification and Git diff → Hy3 performs the semantic review → local code validates the structured result and every cited location → Markdown and JSON report **READY**, **NOT READY**, or **NEEDS INFORMATION** with requirement coverage, P0–P3 findings, missing tests, uncertainties, and verifiable provenance.

The reviewer supports both report-oriented CLI use and a loopback-only staged-browser workflow. It never edits source files, stages changes, commits, resets, or otherwise mutates Git state.

## Live / Hy3 staged-browser demo

https://github.com/user-attachments/assets/838a0cbc-2159-4569-b090-426e2c621d75

[Open the repository-tracked 41.567-second MP4](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/blob/main/docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4)

This real Live / Hy3 run starts from:

`hy3-review-staged --spec examples/spec.md`

It automatically reads the selected specification and staged Git diff, opens the loopback browser console with both inputs preloaded, and performs a real Hy3 semantic review. The demonstrated run returns **NOT READY** with requirement-level coverage, verified specification and diff citations, implementation and test findings, missing boundary and invalid-input tests, and Live / Hy3 execution provenance. Local schema validation and evidence validation both pass, and the validated result can be downloaded as Markdown or JSON.

Live model output may vary between runs, so exact coverage counts, finding counts, missing-test counts, and severity distribution are not fixed claims.

### Deterministic Offline / Fake preview

![Offline browser review showing NOT READY, requirement coverage, evidence, and validation](docs/assets/browser/review-console-1440x900.png)

_Real local Chrome capture at 1440×900 using the deterministic **OFFLINE / FAKE** provider. This screenshot demonstrates the reproducible local validation and rendering path; it is not a real Hy3 call._

## Recommended real workflow: staged browser review

One-time local setup, inside this checkout:

```powershell
npm ci
npm link
```

`npm link` installs the `hy3-review-staged` executable declared by this package's `bin` entry. After that, from any Git repository with a staged change:

```powershell
hy3-review-staged --spec examples/spec.md
```

The command treats the Git repository containing the current working directory as the reviewed repository: it reads the explicit specification file, captures the staged diff with the fixed read-only command `git diff --cached --no-ext-diff --no-textconv --no-color`, starts the loopback-only review console, and opens the browser with both inputs preloaded. A banner marks the input source as a **STAGED GIT CHANGE** showing only the repository basename, current branch, and repo-relative spec path — never a full local path.

**Live / Hy3 is always preselected**, whether or not a credential is configured, and the primary action reads **Review with Hy3**. Without a usable server credential the console immediately shows an actionable error instead of running; switching to **Offline / Fake** is an explicit manual choice, never a silent fallback.

Inside this checkout the equivalent development form is:

```powershell
npm run review:staged:web -- --spec examples/spec.md
```

Without linking, another repository can still be reviewed through npm's `--prefix` option. The reviewed repository is the one containing the directory where the command is invoked:

```powershell
npm run --prefix <showcase-checkout> review:staged:web -- --spec examples/spec.md
```

Plain `npm run review:staged:web` works only inside this checkout; it is not available from an unrelated repository.

Boundaries: the bootstrap metadata is projected onto a fixed field whitelist — source type, repository basename, branch, repo-relative spec path, and the fixed diff command — and the launcher adds no credential, environment configuration, absolute-path metadata, or unknown fields. The specification and staged diff themselves are intentionally delivered to the browser verbatim as review input, so **do not include or stage secrets in the specification or diff**. The browser cannot submit filesystem paths, browse the repository, or run Git or shell commands, and the server-side TokenHub credential never leaves the local server process. The reviewed repository is never staged, modified, committed, or reset.

Useful flags: `--port <0-65535>`, `--host 127.0.0.1|localhost|::1`, and `--no-open` to skip the automatic browser launch. The spec path must be a regular file inside the reviewed repository; a missing spec, an empty staged index, a non-Git directory, or an occupied port each fail with a clear nonzero-exit error, and launcher errors never echo absolute local paths or raw Git stderr.

## Deterministic offline browser demo

No credential is needed:

```powershell
npm ci
npm run serve
```

Open the printed loopback URL, select **Load sample**, keep **Offline / Fake** selected, then select **Start review**. This proves reproducibility and the local schema/evidence pipeline — it is a deterministic local fake, not a real Hy3 call, and every stage and artifact stays labelled **OFFLINE / FAKE**.

The CLI equivalent:

```powershell
npm run demo:offline
```

The deterministic sample produces **NOT READY** with **2/5 met**: R1 and R2 are met, while R3, R4, and R5 are missing. Its two P1 findings cover the strict `>` check that leaves exactly 30:00 active and the absent rejection of a future `lastSeen`; its three missing tests cover 29:59, exactly 30:00, and `lastSeen > now`. It uses the same input preparation, streaming-shaped provider path, JSON contract, evidence validation, renderer, and atomic output bundle as live mode.

## Codex staged-diff workflow

Codex uses the repository's supported [`AGENTS.md`](AGENTS.md) guidance to invoke a thin wrapper after the intended change is staged:

```powershell
npm run review:staged -- --spec examples/spec.md --output reports/review.md
```

The wrapper adds only `--git` and calls the same exported CLI entrypoint as direct use. The reviewer executes this read-only command:

```text
git diff --cached --no-ext-diff --no-textconv --no-color
```

An empty staged diff fails clearly. The reviewer never falls back to unstaged files, stages changes, commits, resets, checks out files, or changes the working tree. The human owns the specification, staged scope, test execution, security review, and merge decision.

The browser launcher (`hy3-review-staged` after `npm link`, or `npm run review:staged:web` inside this checkout) wraps the identical fixed diff command and repository boundary; it adds only the sanitized bootstrap payload and the loopback console on top of the same review engine.

Full boundary and command details: [Codex workflow guide](docs/CODEX_WORKFLOW.md).

## Live TokenHub setup

Create a region-scoped TokenHub key and keep it in a local secret store or `.env` file, which is ignored:

```dotenv
TOKENHUB_API_KEY=your_tokenhub_api_key_here
HY3_BASE_URL=https://tokenhub.tencentmaas.com/v1
HY3_MODEL=hy3
```

| Region | Base URL | Status here |
| --- | --- | --- |
| Guangzhou / China mainland | `https://tokenhub.tencentmaas.com/v1` | Safe default; previously live-tested |
| Singapore / global | `https://tokenhub-intl.tencentmaas.com/v1` | Officially documented; not tested in this repository |

The key and endpoint must belong to the same region. Tencent's official docs support authenticated `GET /v1/models`, so preflight sends no specification or diff:

```powershell
npm run check
```

It distinguishes endpoint failure, authentication failure, unavailable/offline model, explicit region errors, malformed responses, and timeout. A generic `401` is reported as authentication failure with a region diagnostic hint; it is not falsely claimed as proven region mismatch.

Official references: [API domains and model list](https://cloud.tencent.com/document/product/1823/130078), [API-key regions and access scope](https://cloud.tencent.com/document/product/1823/130090), [Hy3 invocation](https://cloud.tencent.com/document/product/1823/132252), and [error codes](https://cloud.tencent.com/document/product/1823/131595).

Then run one bounded live CLI review:

```powershell
npm run review:staged -- --spec examples/spec.md --output reports/review.md
```

Or launch the recommended staged-browser workflow from the repository being reviewed:

```powershell
hy3-review-staged --spec examples/spec.md
```

Inside the reviewer checkout, the equivalent development command is:

```powershell
npm run review:staged:web -- --spec examples/spec.md
```

The repository includes the [sanitized record of one bounded live verification](docs/evidence/live-verification-2026-07-22.md), its byte-for-byte retained [Markdown report](docs/evidence/live-report-2026-07-22.md), and [structured JSON/provenance](docs/evidence/live-report-2026-07-22.json). They record the real finish reason, request-ID presence, hashes, validation outcome, and producing tool version `1.1.0` without retaining credentials or absolute paths. Evidence hardening did not re-execute or rewrite this run. Its older capture version is intentionally retained in the published `v1.2.0` repository release. This CLI Live bundle is a separate run from the current staged-browser video and is not presented as that video's downloaded report.

## Direct CLI

The standalone core remains available outside Codex:

```powershell
# File inputs
node hy3_showcase.js diff-review --spec issue.md --diff change.diff

# Standard-input diff
git diff | node hy3_showcase.js diff-review --spec issue.md --diff -

# Staged changes only
node hy3_showcase.js diff-review --spec issue.md --git --output reports/review.md

# Deterministic fixture
node hy3_showcase.js diff-review --offline --fixture missing-tests `
  --spec samples/offline/missing-tests/spec.md `
  --diff samples/offline/missing-tests/change.diff
```

Use `--no-stream`, `--timeout <1-3600>`, or one of the six offline fixtures: `compliant`, `missing-behavior`, `missing-tests`, `security`, `ambiguous`, and `prompt-injection`. Run `node hy3_showcase.js diff-review --help` for the complete reference.

## Review contract and evidence

Provider text is never treated as a completed Markdown report. Hy3 must return one JSON object with:

```json
{
  "verdict": "ready | not_ready | needs_information",
  "summary": "...",
  "coverage": [{
    "requirementId": "R1",
    "status": "met | partial | missing | uncertain",
    "explanation": "...",
    "evidence": []
  }],
  "findings": [{
    "severity": "P0 | P1 | P2 | P3",
    "title": "...",
    "explanation": "...",
    "evidence": [],
    "recommendation": "..."
  }],
  "missingTests": [],
  "uncertainties": []
}
```

Runtime validation rejects malformed JSON, missing or unknown fields, unknown enums, empty findings, truncation, content filtering, and unexpected finish reasons. Schema or evidence errors allow **one** repair call with the validation errors, bounded invalid output, and the immutable evidence catalog. Repair has its own 30-second ceiling and never loops.

Before a provider call, local code:

- normalizes UTF-8 line endings without stripping artifact content;
- assigns stable requirement IDs and specification lines;
- parses unified-diff paths plus added, deleted, and context locations;
- hashes the exact normalized specification and diff with SHA-256; and
- represents the artifacts as JSON data separated from system/task instructions.

After generation, local evidence validation rejects nonexistent requirement IDs, paths not in the reviewed diff, out-of-range or non-contiguous lines, and quotes that do not match the normalized input. `met` and `partial` coverage require both specification and diff evidence; a genuinely missing requirement can cite the specification and state that implementation evidence was not found.

These checks prove citation integrity, not semantic correctness. Hy3 conclusions remain advisory.

## Output and provenance

`--output reports/review.md` transactionally publishes:

- `reports/review.md` — human-readable verdict, coverage, findings, missing tests, uncertainties, evidence, and provenance;
- `reports/review.json` — the same validated result plus its compact provenance manifest.

Both files are staged, synchronized, and atomically renamed. A failed validation, cancellation, timeout, provider failure, or publication error leaves no partial new report and rolls an existing bundle back.

Provenance includes tool/version, live or offline mode, model, sanitized provider host, streaming mode, timestamp, exact input hashes and counts, finish reason, schema/evidence status, safe request ID when provided, repair status, and output-format version. It excludes API keys, authorization headers, environment dumps, absolute user paths, and source content beyond validated evidence quotes.

## Reliability and security

- One total request timeout and propagated `AbortSignal`; Ctrl+C exits with code 130.
- At most two retries for temporary network errors, HTTP 408/429, and documented retryable 5xx codes.
- Bounded exponential backoff with jitter; valid `Retry-After` is honored within the total bounded window.
- No retries for bad credentials, unavailable/unsupported models, malformed requests, local validation failures, cancellation, or schema repair errors.
- Secrets are redacted from HTTP bodies, nested provider errors, retry failures, preflight, browser errors, and top-level CLI errors.
- Specification and diff content is inert data. Artifact text cannot choose paths, provider settings, output locations, permissions, network requests, or shell commands.
- Prompt-injection risk is reduced through JSON data boundaries, no artifact-driven tools, bounded inputs, strict schema validation, and local evidence validation; it is not eliminated.

## Browser console

The browser console is a loopback-only interface over the same `reviewArtifacts` engine — there is no second review pipeline. It provides:

- three-column specification, unified diff, and structured result layout;
- bundled sample, Offline / Live mode, immediate progress, cancellation, and duplicate/stale-response prevention;
- a staged-input state: launched through the staged launcher (`hy3-review-staged` or `review:staged:web`), the console preloads both editors, shows a **STAGED GIT CHANGE** banner with repository basename, branch, and repo-relative spec path, always preselects Live / Hy3 with an actionable error when no credential is configured, relabels the primary action **Review with Hy3**, and flags when preloaded inputs are edited;
- verdict, coverage matrix, P0–P3 findings, expandable evidence, missing tests, uncertainties, hashes, and validation status;
- client-side Markdown/JSON downloads of the already validated response; and
- associated labels, keyboard operation, visible focus, `aria-live` status, disabled states, readable contrast, responsive layout, and reduced-motion support.

The key stays server-side. The server binds to loopback by default, checks Host/origin, serves a fixed file whitelist, enforces request and core artifact limits, returns no raw provider stack trace, and offers no arbitrary file or shell endpoint. The staged bootstrap payload is projected onto a fixed field whitelist before serving: its metadata — source type, repository basename, branch, repo-relative spec path, and fixed diff command — adds no credential, environment value, or absolute path, and unknown fields are dropped. The specification and diff artifacts pass through verbatim as review input: they contain exactly what the user wrote and staged, so secrets must not be placed in them.

## Offline evaluation and tests

```powershell
npm run lint
npm run docs:check
npm run build:browser
npm run evidence:verify
npm run package:smoke
npm test
npm run eval:offline
```

The current suite passes **241/241 Node tests**. The six self-authored, license-safe regression cases pass **42/42 deterministic evaluation checks** measuring schema validity, exact verdict and per-requirement status maps, exact met counts, fixture-specific findings and missing tests, citation validity, fabricated-evidence rejection, secret redaction, prompt-injection boundaries, deterministic output, and absence of partial output after failure/cancellation. Named fixtures fail when an expected requirement or exact diff selector cannot be resolved; unknown automatic input remains uncertain instead of defaulting to met. This small corpus is regression evidence, not a claim of benchmark superiority. [CI](.github/workflows/ci.yml) runs clean installation, syntax checks, documentation checks, browser static verification, repository-checkout evidence verification, the full tests, and offline evaluation on Ubuntu and Windows with Node 18.x and 24.x; one Ubuntu/Node 24 job also runs `npm pack --dry-run` and the extracted packed-CLI smoke. Live evaluation never runs automatically in CI.

## Historical evidence

The [31-second MP4](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/blob/main/docs/assets/hy3-spec-to-diff-demo.mp4) is real TokenHub CLI evidence recorded against an earlier revision of the core reviewer, before the browser, structured-schema, and evidence-verification upgrades. It is retained as historical evidence for that revision only and must not be presented as the current workflow — the current workflow is the [41.567-second Live / Hy3 staged-browser demo](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/blob/main/docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4) linked at the top. Never present an offline result as live. The demo record and reproduction guide is [docs/DEMO.md](docs/DEMO.md).

## Scope and limitations

This repository intentionally has no database, login, accounts, history system, RAG, vector store, autonomous coding loop, automatic staging/commits, PR commenting, or cloud deployment layer.

Remaining model-dependent limits:

- local evidence checks cannot prove behavioral correctness or detect every missing semantic relationship;
- the npm package omits repository-only MP4 evidence and cannot satisfy the complete `repository_checkout` evidence verification scope;
- textual safety scanning cannot inspect PNG pixels, PNG ancillary chunks, MP4 frames, or MP4 container metadata, so binary media still needs manual visual privacy review and separate metadata review;
- requirement extraction is deterministic Markdown heuristics, not a formal requirements language;
- a listed TokenHub model may still be inaccessible to a key with different scope, which an actual live call can reveal;
- transient provider behavior and model output quality remain external dependencies.

[ISC](LICENSE)
