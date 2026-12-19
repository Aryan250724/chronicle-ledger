# ChronicleLedger

A local-first, evidence-backed **GenAI Year-in-Review Analyst** built for end-to-end hackathon evaluation across **Workflow Completeness, Code Quality, Problem Alignment, Security, Efficiency, Testing, and Accessibility**.

## Problem Statement Alignment Matrix

| Challenge Requirement | Implementation / Proof |
| --- | --- |
| Multi-source ingestion & fixtures | `.md`/`.txt`, `.ics`, `.csv`, `.json` parsers + Full Year, Thin Evidence, and Privacy Edge Case fixtures |
| Evidence-backed insights & abstention | Citations with file/date/row/line/UID + thin-evidence guard (`< 8` records, `< 3` months, or `< 2` source kinds) |
| Interactive Q&A & deterministic reshape | Challenge/reframe recomputes drain scores, Q&A, Next-Year Plan, and Shareable Story |
| Privacy & fail-closed exports | `RedactionGate`, anti-inference recomputation, `leakScanner`, CSV formula-injection guard, server-side-only key |
| Verification | `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build` |

## What It Does

1. **Heterogeneous Ingestion** — Parses `.md`/`.txt` journals, `.ics` calendars (RFC 5545), `.csv` expenses/activities (exact 1-based row refs), `.json` project logs, and retrospectives. Ships with 3 one-click fixtures: **Full Year (2026)**, **Sparse / Thin Evidence**, and **Privacy Edge Case**.
2. **Evidence-Backed Insights & Explicit Thin Evidence** — Surfaces **Patterns**, **Turning Points**, and **Blind Spots** where every claim cites exact source files, dates, and row/line/UID locations. When data falls below threshold (`< 8` records, `< 3` distinct months, or `< 2` source kinds), the app enters explicit **Thin Evidence** mode with actual counts and refuses to fabricate confident trends.
3. **Interactive Q&A & Challenge / Reshape Loop** — Answers questions including *"Which months drained me most, and why?"* with clickable citation chips and honest abstention on thin evidence. Challenging or reframing a conclusion deterministically recomputes downstream insights, monthly drain scores, Q&A answers, Next-Year Plan goals, and the Shareable Story.
4. **Next-Year Plan & Fail-Closed Shareable Story** — Generates a realistic Stop/Keep/Guardrail/Experiment plan (dropping goals tied to disputed insights, marking thin-evidence plans `exploratoryOnly`). The Shareable Story is built **exclusively** from a `RedactionGate` public-only allowlist projection, recomputed without private records to prevent inference leaks, and verified by a post-generation leak scanner before enabling copy/export.

## Quick Start

```bash
npm.cmd install
npm.cmd run dev

*(On Windows PowerShell where `npm.ps1` is blocked by execution policy, use `npm.cmd`.)*

### Optional Gemini Proxy Server (Server-Side Key Only)

The app runs 100% offline using its deterministic engine. To optionally enable cloud-assisted Q&A (still strictly limited to `RedactionGate`-filtered public snippets):

1. Copy `.env.example` to `.env` and set `GEMINI_API_KEY`.
2. Start the thin zero-framework Node proxy:
   ```bash
   npm.cmd run dev:server
   ```
3. Run the Vite dev server (`npm.cmd run dev`).

## Verification Scripts

```bash
npm.cmd run typecheck   # Strict TS check for app + server
npm.cmd test            # Vitest unit, privacy, reshape, and UI integration suite
npm.cmd run build       # Typecheck + production Vite bundle
```

Security & Privacy Highlights
Fail-closed RedactionGate (src/core/privacy/redactionGate.ts) strips private records before Shareable Story generation, optional localStorage persistence, and outbound LLM requests.

Anti-inference recomputation: metrics, insights, and plan summaries inside ShareableStory are computed solely from public records and never mention hidden counts.

Post-generation leak scanner (src/core/privacy/leakScanner.ts) blocks exports if any private ID, filename, unique title, or distinctive 4-gram appears in generated output.

CSV formula injection guard (src/core/export/csvSafe.ts) neutralizes =, +, -, @, tab, and CR prefixes on export.

CSP headers, upload caps (5 MB / 10,000 rows), no dangerouslySetInnerHTML, and server-side-only API key.
