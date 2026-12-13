# CLI feasibility probes

Development probes for Linux and Bun. The companion shares their drivers.
Run the offline checks from the repository root with `bun test scripts/cli-providers`.
The tests put fake executables on a private PATH and require no login.

## Opt-in account tests

Use a disposable, unprivileged environment with only the intended CLI installed
and signed in. Keep project files, Docker access, unrelated credentials, managed
hooks and plugins out of the CLI environment. The flags reduce native capabilities.
They do not establish isolation. Rejecting a native event after execution cannot
undo an action. Verify native tools separately before any production integration.

The commands below consume account usage. Replace MODEL with an available model.
The optional last argument is the number of repetitions (1–20, default 1).

```sh
bun scripts/cli-providers/probe.ts claude-code MODEL 1
bun scripts/cli-providers/probe.ts codex MODEL 1
```

Each repetition allows three minutes for three fresh processes. The first
requests a synthetic memory lookup. The next must pass its random result to
Cobble's actual Plan mode send_reply through runToolCall. The last must return
OK without tools. No user conversation is read and no message is posted.
The script prints JSON lines with elapsed times and reported token counts or a
failure category. Ctrl+C cancels the active process group.

The local help checks used Claude Code 2.1.346 and Codex CLI 0.177.3.
CLI output fixtures are synthetic. Record actual event shapes and verify the
flags with each pinned version before treating results as representative.
Twenty repeats of this probe alone do not satisfy section 3.4 of the plan.
Still exercise the full bot loop with representative coordinator tools,
deferred loading, question cards, bad arguments, long transcripts, restricted
operations, account failures and native action attempts in isolation.

## Scenario suite and control checks

These are separate opt-in runs. The suite runs ten scenarios twice, up to 30
model calls. The control checks start two more calls, cancelling the first.

```sh
bun scripts/cli-providers/scenarios.ts codex MODEL
bun scripts/cli-providers/check-controls.ts MODEL [codex|claude-code]
```

The scenario suite also accepts claude-code. Each JSON line records a scenario,
timings, reported usage and a failure category if applicable. Count only lines
without a failure as successes. A provider failure can stop the run early.

### Codex results, 2026-12-12

Codex CLI 0.177.3 with gpt-5.6-luna passed 20/20 synthetic scenarios.
Both passes covered direct reply, memory lookup, deferred lookup, two calls
in one turn, long history, invalid argument recovery, a question, Plan mode
rejection recovery, a large tool list and plain text. The 30 calls took
238.528 seconds in total (7.95 seconds on average) and reported 282,356
input tokens including 70,400 cached, plus 2,433 output tokens. These totals
exclude the initial smoke test and control checks.

The cancellation probe returned after 1,515 ms with a 1,500 ms timer.
The native shell request was declined with no native action event observed.
This is a behavioural check only. Verify effective tool availability and
isolation in the intended container separately.

The suite invokes runToolCall and the real Plan mode send_reply. It simulates
memory, question and deferred tools, supplies a synthetic large catalog, and
drives the sequence itself. The separate offline integration runs both fake CLIs through runTextLoop.
Live coordinator definitions, independent isolation checks and authenticated
Claude testing remain open.

### Claude Code preflight

Claude Code 2.1.346 rejects the 2020-12 schema dialect before generation.
The Claude command uses draft 7 for the same envelope. The first networked
Sonnet probe after that fix reported a rate limit, so no reliability score
is available. Once capacity returns, run the smoke test before the suite.

```sh
bun scripts/cli-providers/probe.ts claude-code sonnet 1
bun scripts/cli-providers/scenarios.ts claude-code sonnet
bun scripts/cli-providers/check-controls.ts sonnet claude-code
```
