# Demo record and reproduction guide

Three pieces of demo media exist: the recorded current Live / Hy3 staged-browser demo, a deterministic Offline / Fake workflow anyone can reproduce without a credential, and a historical CLI recording from an earlier revision. Never splice, speed up, or relabel a fake result as live.

The current browser demo and evidence boundaries are published with [`v1.2.0`](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/releases/tag/v1.2.0). A later README-only synchronization on `main` does not change the tagged media or runtime.

## 1. Current demo — recorded Live / Hy3 staged-browser review

[`docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4`](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/blob/main/docs/assets/browser/codex-hy3-staged-browser-live-demo.mp4) is a 41.567-second recording of one real Live / Hy3 execution of the current workflow: staged Git change → browser inputs automatically populated → Hy3 semantic review → local schema validation → local evidence verification → Markdown/JSON report.

The recording demonstrates:

- the run starting from `hy3-review-staged --spec examples/spec.md` in a Git repository with a staged change;
- the review console opening with the staged specification and diff automatically preloaded and **Live / Hy3** selected;
- a **NOT READY** verdict with requirement-level coverage;
- verified specification and diff citations, multiple implementation/test findings, and missing boundary and invalid-input tests;
- closing Live / Hy3 provenance: live mode, `hy3` model, streaming enabled, schema validation passed, evidence validation passed, and SHA-256 input hashes.

No API key, username, absolute path, browser-profile UI, or unrelated notification appears in the recording.

Live output is a real model response, so exact met counts, finding severities, and wording can vary between live runs. The stable demonstrated facts are the ones listed above; fixed counts such as "2/5 met" or "two P1 findings" are guaranteed only by the deterministic offline fixture below.

The retained current-engine CLI Live [Markdown report](evidence/live-report-2026-07-22.md), [structured JSON/provenance](evidence/live-report-2026-07-22.json), and [execution record](evidence/live-verification-2026-07-22.md) are a separate bounded run captured with tool version `1.1.0`. Evidence hardening did not re-execute or rewrite that run. Keeping this older capture in the published [`v1.2.0` release](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/releases/tag/v1.2.0) is expected and honest, and it must not be presented as the report downloaded in this browser recording.

## 2. Deterministic Offline / Fake browser workflow (reproducible without a credential)

```powershell
npm ci
npm run serve
```

Open the printed loopback URL, select **Load sample**, keep **Offline / Fake** selected, then **Start review**. This proves reproducibility and the local schema/evidence pipeline; it is a deterministic local fake, not a real Hy3 call, and every stage stays labelled **OFFLINE / FAKE**. The CLI equivalent is `npm run demo:offline`.

The deterministic sample produces exactly **NOT READY** with **2/5 met** (R1 and R2 met; R3, R4, and R5 missing), two P1 findings (the strict `>` check that leaves exactly 30:00 active, and acceptance of a future `lastSeen`), and three missing tests (29:59 active, exactly 30:00 expired, and `lastSeen > now` rejected).

Real-Chrome captures of this offline console at 1366×768, 1440×900 (the README preview), and 1920×1080 are retained under [`docs/assets/browser/`](assets/browser/) as responsive validation evidence.

## 3. Historical evidence — 31-second live CLI recording

[`docs/assets/hy3-spec-to-diff-demo.mp4`](https://github.com/Small-fish-QAQ/hy3-tokenhub-spec-diff-reviewer/blob/main/docs/assets/hy3-spec-to-diff-demo.mp4) is real TokenHub CLI evidence recorded against an earlier revision of the core reviewer, before the browser, structured-schema, and evidence-verification upgrades. It is retained as historical evidence only and must not be presented as the current browser/schema workflow.

## Reproducing the staged browser workflow

One-time preparation inside the showcase checkout:

```powershell
npm ci
npm run check   # run live only after this preflight succeeds
npm link
```

`npm link` installs the `hy3-review-staged` executable, so no absolute showcase path appears on screen. Then create a self-authored staged sample in a disposable local Git repository or worktree — never a work repository — and run from inside it:

```powershell
git init hy3-staged-demo; cd hy3-staged-demo
# Copy samples/offline/missing-behavior/spec.md to examples/spec.md and create
# src/session.js with the four added lines from samples/offline/missing-behavior/change.diff.
git add src/session.js
hy3-review-staged --spec examples/spec.md
```

The reviewed repository is the Git repository containing the directory where the command runs. The launcher prints only the repository basename, branch, relative spec path, and line counts. Without linking, `npm run --prefix <showcase-checkout> review:staged:web -- --spec examples/spec.md` behaves the same, but the command line itself shows the checkout path, so prefer the linked executable on screen.

Without a usable server credential the console shows an actionable error in the preselected Live / Hy3 mode; switching to **Offline / Fake** is an explicit manual choice and must stay labelled as such.

## Hygiene for any future re-recording

- Capture at 1440×900 or 1920×1080 with browser zoom at 100%, and keep the export at or below 60 seconds.
- Show no API key, authorization header, `.env` contents, username, absolute path, unrelated branch, dirty-worktree noise, notifications, bookmarks, or secrets.
- Keep the mode badge (`LIVE` or `OFFLINE / FAKE`) visible for the whole result sequence, and never present an offline result as live.
- Do not imply that local evidence validation proves semantic correctness: it verifies citation integrity and structure, while Hy3 supplies the semantic review in Live mode.
- Check the browser console for errors and the server terminal for unhandled rejections before the final take.
