# CLI provider checks

Development probes for Linux and Bun. The companion shares their drivers.
Run the offline checks from the repository root with `bun test scripts/cli-providers`.
The tests put fake executables on a private PATH and require no login.

## Live acceptance suite

Run from the repository root with Bun on Linux. Start with preflight. It checks installation,
pinned version, reported login state and model catalog without requesting a generation.
A listed model can still refuse a real turn. All other suites use subscription capacity.
They run only on request, outside `bun run test` and regular CI.

```sh
bun run test:cli:live --suite preflight
bun run test:cli:live
bun run test:cli:live --provider claude-code --model sonnet --suite browser
bun run test:cli:live --provider copilot --suite connectors
bun run test:cli:live --provider codex --suite full
bun run test:cli:live --provider claude-code --suite invoice-file --repeat 3
bun run test:cli:live --suite reliability --report /tmp/cli-reliability.jsonl
```

By default the runner tries Codex, Claude Code and GitHub Copilot sequentially, using each
installed CLI's default local login. It ignores CLI_ACCOUNT. Use a dedicated test user
or disposable environment with only intended sign-ins. The CLIs run locally with their
usual access to that user's files and configuration. The disposable database and
private socket isolate the test records, but don't sandbox the executables. Disable
unrelated hooks, plugins and instructions. See the precautions below.

Use `--provider` with a driver name and optionally `--model` to select a catalog entry.
Default preferences are gpt-5.6-luna for Codex, fusion-standard for Copilot and sonnet for Claude Code,
then the first listed model. Each run pins one model, disables fallback and checks
the provider and model at the companion socket. A failed preflight or exhausted quota
leaves remaining cases untested and the runner moves on to the next provider.

| Suite | Coverage per provider |
| --- | --- |
| smoke (default) | 5 checks for replies, tool results, memory, connector lookup and Plan mode |
| full | 40 production text-loop cases, 10 driver protocol cases and 2 control probes |
| reliability | Three full passes, 156 cases per provider. Override with `--repeat 1` through `--repeat 20` on any suite |
| conversation, tools, recovery | History, structured replies, argument shapes, result chaining, tool errors |
| crew, permissions, memory, tasks, plans | Workspace queries, access boundaries, saved memory, task changes, persisted plan and question cards |
| connectors | Real router with local Orders accounts and simulated actions. Covers search, schema, execution, account choice and a note write |
| mcp, browser, computer | In-memory MCP server and SDK client, headless Chromium form submission, computer file reads, edits and writes |
| protocol, controls | Standalone driver scenarios below, cancellation and native shell refusal |

A case name from `live-cases.ts` or `live-workflows.ts` also works as the suite.
The browser requires `chromium` or `google-chrome` on PATH. The fixture accepts
a customer through one MCP tool and automates a fixed local form, verifying both the HTTP
submission and rendered reference. The combined invoice-file case also verifies the
saved file. The real computer file tools use a loopback HTTP fixture with files in
memory. No model command is passed to the host shell by the fixtures.

The suite does not exercise the web UI, queue scheduling, full bot prompts,
Docker desktop interaction, arbitrary browser navigation, external connector OAuth
or live third-party writes. The controls measure CLI behaviour and cannot prove isolation.

Each three-minute case can require multiple generations. Ctrl+C cancels the run.
The terminal summary separates passed, failed, blocked and skipped cases. A nonzero
exit means coverage failed or was incomplete. A private JSONL report in the current
directory (or a new path supplied with `--report`) records provider, model, CLI
version, elapsed time, outcome and available call metrics. Text-loop rows include
proposed tool names. Assertions independently check results and persisted changes.
Reports omit prompts, arguments, replies and raw CLI diagnostics. Compare results
for the same model and version before drawing conclusions about reliability.

## Individual feasibility probes

### Opt-in account tests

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
