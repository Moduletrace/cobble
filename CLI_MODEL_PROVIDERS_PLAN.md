# CLI model providers for Cobble

## 1. Overview

Add Claude Code and OpenAI Codex as first-class text model providers in Cobble, alongside OpenRouter, OpenAI and the existing OpenAI-compatible providers.

Users will authenticate through the official CLIs, select their available models in Settings, assign them to individual bots and workspaces, and include them in fallback chains.

Cobble retains responsibility for conversation history, memory, instructions, tool execution, permissions, computer access, scheduling and bot behaviour.

Combine [Rakazo's model-provider approach](https://rakazo.com/docs/self-host-models/#claude-code-cli) with [OpenMausBot's provider-driver architecture](https://github.com/milind-soni/OpenMausBot#architecture).

### Agreed first-release scope

| Capability | Decision |
|---|---|
| Claude Code and OpenAI Codex | Included |
| All installations | One shared account per CLI, managed by the super admin |
| Authentication | Official CLI sign-in inside a dedicated container |
| Installation | Optional |
| Interactive conversations | Supported |
| Tasks, routines and hooks | Supported |
| Summaries, session naming and other text calls | Supported |
| Per-bot and workspace models | Supported |
| Explicit fallback models | Supported |
| Automatic free model selection | Excluded |
| Native CLI tools | Disabled |
| Native CLI session management | Deferred |
| Images, audio and video | Existing Cobble media harnesses |
| OpenCode, Gemini CLI and additional CLIs | Future extensions |

Existing installations must continue to work without installing either CLI or running an additional container.

## 2. Architecture

### 2.1 Execution model

```text
                    Cobble application
                            │
              ┌─────────────┴─────────────┐
              │                           │
         Bot replies                Background work
         Conversations              Tasks and routines
         Question cards             Summaries and naming
              │                           │
              └─────────────┬─────────────┘
                            │
                  Harness resolution
                            │
                  Existing text loop
                            │
                   Provider adapter
                            │
              ┌─────────────┴─────────────┐
              │                           │
       OpenAI-compatible             CLI adapter
              │                           │
            HTTPS                  Private socket
              │                           │
       Existing providers       ┌─────────┴─────────┐
                                │   CLI container   │
                                │                   │
                                │  Claude Code      │
                                │  Codex            │
                                └─────────┬─────────┘
                                          │
                              Structured model response
                                          │
                                Cobble tool execution
```

Every CLI model turn follows the existing harness contract.

1. Cobble resolves the selected model and its provider.
2. Cobble prepares the conversation, instructions and available tools.
3. The CLI adapter sends a generation request to the companion container.
4. The container launches the appropriate official CLI.
5. The CLI produces a structured response.
6. The adapter converts that response into the existing `HarnessChatResult`.
7. Cobble validates and executes requested tools.
8. The existing text loop continues until the bot completes its work.

A bot using a CLI model does not need an assigned computer. Its computer remains a separate resource available through Cobble's existing tools.

### 2.2 Responsibility boundaries

| Responsibility | Owner |
|---|---|
| Model selection, fallbacks and cooldowns | Cobble |
| Conversation history and system instructions | Cobble |
| Memory and knowledge | Cobble |
| Tool definitions, validation and execution | Cobble |
| Plan mode and crew permissions | Cobble |
| Computer and browser access | Cobble |
| Tasks and schedules | Cobble |
| Model inference | Official CLI |
| Provider authentication and credential refresh | Official CLI |
| Process lifecycle | CLI container |
| Usage attribution | Cobble |

The CLI container must never receive direct access to Cobble's database, Docker socket, bot computers, application environment or stored secrets.

### 2.3 Proposed code organisation

```text
cli-providers/
├── Dockerfile
├── package.json
├── bun.lock
├── server.ts
├── drivers/
│   ├── claude-code/
│   └── codex/
├── runtime/
│   ├── process management
│   ├── cancellation
│   ├── concurrency
│   └── temporary directories
└── tests/

src/harness/providers/
├── openai-compatible/
├── cli/
│   ├── shared adapter
│   ├── container client
│   ├── message serialisation
│   ├── structured response parsing
│   └── error translation
└── grab-harness-adapter.ts

packages/cli-provider-protocol/
├── request types
├── response types
├── validation schemas
└── protocol version
```

Use Bun for the companion service, shared TypeScript definitions and Zod v4 for request and response validation. Keep provider-specific CLI arguments and output parsing inside their respective drivers.

## 3. Phase one: Prove the execution model

**Priority: Critical. Complete before building the settings interface or production deployment.**

The most consequential uncertainty is whether both CLIs can reliably participate in Cobble's existing tool loop.

### 3.1 Build isolated prototypes

Create development-only prototypes for Claude Code and Codex that receive the same input as a Cobble text model.

Each prototype must accept a selected model, system instructions, conversation messages, previous assistant tool calls and their results, available tool definitions, an execution deadline and an abort signal.

Start with a fresh CLI process for every model turn. Use the official non-interactive interfaces and structured output capabilities.

| Provider | Initial integration |
|---|---|
| Claude Code | Print mode, JSON output, JSON Schema, built-in tools disabled |
| Codex | `codex exec`, JSON events, output schema, ephemeral execution, native execution capabilities disabled |

Verify the precise supported arguments against the CLI versions selected for the image. See the [Claude Code CLI documentation](https://code.claude.com/docs/en/cli-reference) and [Codex non-interactive documentation](https://developers.openai.com/codex/noninteractive/).

### 3.2 Establish a common response format

Both drivers should produce a minimal structured response compatible with Cobble's existing model result.

```ts
type CliModelResponse = {
    text: string | null;
    tool_calls: {
        name: string;
        arguments: string;
    }[];
};
```

Example response for a tool request

```json
{
    "text": null,
    "tool_calls": [
        {
            "name": "send_reply",
            "arguments": "{\"message\":\"The document is ready.\"}"
        }
    ]
}
```

The example arguments are illustrative. The actual argument schema must always come from Cobble's live tool definitions.

The adapter generates unique tool call IDs and preserves those IDs when sending tool results on subsequent turns.

Keep the structured output schema small. Supply the available tool names, descriptions and argument schemas in the prepared model input, then validate returned calls against Cobble's actual tool registry.

### 3.3 Verify tool-loop compatibility

Run the following scenarios independently against both CLIs.

| Scenario | Expected result |
|---|---|
| Simple conversation | Calls `send_reply` successfully |
| Plain text generation | Returns text without requiring a tool |
| Read memory | Requests the relevant Cobble tool |
| Multi-step task | Uses a tool result to decide the next action |
| Multiple tool calls | Returns independently identifiable calls |
| Deferred tools | Requests `load_tools`, then uses the newly available tool |
| Question card | Uses `ask_user` and ends the appropriate turn |
| Plan mode | Restricted operations remain blocked |
| Invalid arguments | Cobble reports the validation failure to the model |
| Long conversation | Preserves message roles and prior tool results |
| Cancellation | Terminates the CLI and its child processes |
| Expired authentication | Returns an actionable provider error |
| Usage limit reached | Returns a classified rate-limit error |
| Native tool attempt | Cannot execute outside Cobble |

Test representative real Cobble prompts and tool sets, including the coordinator's larger tool collection.

### 3.4 Acceptance gate

A driver advances to production integration only when it can meet all of these conditions.

- Complete at least 19 of 20 repeated representative tool-loop scenarios without manual intervention.
- Deliver a reply through the actual `send_reply` tool.
- Complete a multi-step run involving previously returned tool results.
- Handle ordinary text-only calls correctly.
- Prevent native CLI tools from performing independent actions.
- Stop cleanly when cancelled.
- Distinguish invalid output, authentication failure and provider usage limits.

Record latency, token consumption and failure patterns for both providers.

If structured responses prove unreliable for either provider, implement a private, run-scoped MCP bridge for that provider as a separate fallback design. The bridge must route calls through Cobble's existing validation and permission checks. Do not silently enable native CLI tools or replace the existing bot loop.

## 4. Phase two: Build the CLI companion container

### 4.1 Container design

Introduce an optional companion container named `cobble-cli-providers`, following the existing project's Docker deployment conventions.

```text
Cobble installation
│
├── cobble
│   ├── Application
│   ├── Database
│   └── CLI communication socket
│
├── cobble-cli-providers
│   ├── Bun service
│   ├── Claude Code
│   ├── Codex
│   ├── Persistent authentication
│   └── CLI communication socket
│
└── Existing bot computers
```

The container runs as an unprivileged user and has its own persistent authentication storage.

Use a shared Unix domain socket for communication between the application and the companion service. Mount its dedicated directory into those two containers only.

Do not expose a TCP port or attach the companion's control interface to the network used by bot computers. The companion needs outbound connectivity to the official model providers.

### 4.2 Installation and packaging

Extend `install.sh` with an optional installation mode.

```bash
./install.sh --cli-providers
```

Support enabling the companion on an existing installation without recreating the database or losing configuration.

The installer must perform the following steps.

- Remember whether CLI support is enabled across updates.
- Pull the matching version of the companion image.
- Create dedicated authentication storage and a socket directory.
- Configure ownership and SELinux-compatible mounts.
- Start the companion with restart policies and resource limits.
- Mount the communication directory into Cobble.
- Preserve authentication across upgrades and restarts.
- Support disabling CLI support while retaining credentials.
- Require explicit removal to delete saved CLI authentication.

Keep the existing installation path unchanged when CLI support is disabled.

Use the official, unmodified CLI distributions. Pin tested versions and review packaging requirements before publishing images. Anthropic documents specific conditions for products that preinstall or run Claude Code, including authentication and distribution requirements. See [Claude Code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance).

Where redistribution is unsuitable, install the official CLI during companion setup from its official source.

### 4.3 Internal communication protocol

Use a versioned, private HTTP interface over the Unix socket.

| Endpoint | Purpose |
|---|---|
| `GET /v1/health` | Service availability and protocol compatibility |
| `GET /v1/providers` | Installed CLIs, versions and authentication status |
| `GET /v1/providers/:kind/models` | Available model catalog |
| `POST /v1/generate` | Run one model turn |
| `POST /v1/cancel/:request_id` | Cancel a running request |

A generation request carries the prepared model input and tool definitions.

```ts
type CliGenerationRequest = {
    request_id: string;
    provider: "claude-code" | "codex";
    model: string;
    messages: HarnessMessage[];
    tools: HarnessToolDefinition[];
    max_tokens?: number;
    timeout_ms: number;
};
```

A successful response carries the normalised result and any available usage information.

```ts
type CliGenerationResult = {
    request_id: string;
    text: string | null;
    tool_calls: HarnessToolCall[];
    usage?: HarnessUsage;
    duration_ms: number;
};
```

The protocol must never accept arbitrary executable paths, shell commands, environment variables, working directories or CLI flags from callers. Reject incompatible protocol versions with a clear upgrade message.

### 4.4 Process lifecycle

Implement one shared process manager for all drivers.

- Launch processes using argument arrays through `Bun.spawn`.
- Pass conversation content through standard input or private temporary files.
- Avoid putting large prompts or sensitive content into process arguments.
- Create an isolated working directory for each request.
- Exclude project instructions, unrelated configuration, plugins and external MCP servers.
- Retain only the official authentication state between requests.
- Bound output size and execution time.
- Terminate child processes on cancellation, timeout or lost connections.
- Remove temporary files on completion and recover abandoned directories after a restart.

Start with one concurrent generation per provider. Claude Code and Codex may run concurrently with each other.

Queue additional calls per provider using FIFO ordering. Honour the caller's deadline while waiting, and remove cancelled requests immediately. Make concurrency configurable later if measurements justify it.

## 5. Phase three: Implement provider drivers

### 5.1 Common driver contract

Create a shared interface inside the companion service.

```ts
interface CliProviderDriver {
    status(): Promise<CliProviderStatus>;

    listModels(): Promise<CliProviderModel[]>;

    generate(
        request: CliGenerationRequest,
        signal: AbortSignal,
    ): Promise<CliGenerationResult>;
}
```

Each driver owns its executable discovery, authentication checks, supported CLI version range, model discovery, argument construction, event parsing, usage extraction and provider-specific error translation.

### 5.2 Claude Code driver

Implement Claude Code first.

- Check installation and version.
- Read authentication status using the official CLI.
- Support the user's existing compatible Claude authentication.
- Use non-interactive generation with structured output.
- Disable built-in tools.
- Prevent external MCP servers, skills, hooks and project configuration from introducing executable capabilities.
- Disable persistent conversation sessions for the initial implementation.
- Use Cobble's prepared instructions and transcript.
- Parse the final structured result and available usage metadata.

The first successful end-to-end milestone is a real Cobble bot using Claude Code to call an existing Cobble tool and deliver a final answer through `send_reply`.

### 5.3 Codex driver

Implement the equivalent driver using the official Codex CLI.

- Check installation, version and sign-in state.
- Support ChatGPT authentication through the official CLI.
- Use non-interactive, ephemeral execution.
- Request structured output with the common response schema.
- Disable command execution, web search, external MCP integrations, project instructions and other native action capabilities.
- Use an isolated, read-only execution environment.
- Parse JSON events and final output.
- Extract token usage and termination reasons where available.

Use the [Codex App Server interface](https://developers.openai.com/codex/app-server/) only if the initial prototype establishes that `codex exec` cannot meet tool isolation, structured response or cancellation requirements.

### 5.4 Model discovery

Prefer model information exposed through supported, authenticated CLI interfaces.

When a CLI cannot provide a reliable model list, use these rules.

- Maintain a versioned, curated catalog of supported model identifiers.
- Use stable aliases where the official CLI supports them.
- Mark catalog entries as unverified until successfully used.
- Permit a super admin to enter a supported model identifier manually.
- Validate availability through an explicit model test or actual generation.
- Never perform billable inference during routine catalog synchronisation.

Only advertise capabilities confirmed for the integration. Initial CLI models support text input, text output and Cobble tool calling. They do not advertise native media support or unsupported sampling parameters.

## 6. Phase four: Integrate with Cobble's harness

### 6.1 Provider registry

Extend `src/dict/harness-provider-dict.ts` with two new provider kinds, `claude-code` and `codex`.

Introduce an explicit provider transport classification.

```ts
type HarnessProviderTransport = "http" | "cli";
```

Separate execution location from pricing. A locally installed CLI may consume subscription allowance or incur API charges.

| Property | Claude Code | Codex |
|---|---|---|
| Transport | CLI | CLI |
| API address required | No | No |
| Cobble-managed API key | No | No |
| CLI authentication required | Yes | Yes |
| Text generation | Yes | Yes |
| Cobble tool calling | Yes | Yes |
| Automatic free selection | No | No |
| Native media generation | No | No |

### 6.2 Provider adapter

Update the adapter selection in `src/harness/providers/grab-harness-adapter.ts`. Use one shared CLI adapter for the two CLI provider kinds.

```ts
switch (kind) {
    case "claude-code":
    case "codex":
        return CliHarnessAdapter;

    default:
        return OpenAICompatibleAdapter;
}
```

The CLI adapter implements chat and model listing. Unsupported harness operations return a consistent capability error if reached.

Preserve the current `HarnessChatParams` and `HarnessChatResult` contracts so existing text calls retain their behaviour.

### 6.3 Provider configuration and persistence

The current provider storage assumes an HTTP base URL and optional encrypted API key. Update the save schema, database helpers, public provider representation and runtime configuration resolver to distinguish transports.

For CLI providers, apply the following rules.

- Store the provider kind, display name, enabled state and existing optional configuration.
- Store an empty base URL and no API key.
- Reject submitted HTTP credentials and arbitrary connection addresses.
- Resolve the companion connection from installation configuration.
- Allow one configured provider per CLI kind.
- Keep sign-in information and credentials outside SQLite.

Retain the existing `harness_providers` and `harness_models` tables.

Update the provider-kind schema options and regenerate database types through the project's standard Bun SQLite workflow. Verify whether the generated SQLite schema requires an upgrade migration for the expanded provider-kind values.

Preserve existing provider IDs, model IDs, settings and fallback references.

### 6.4 Authentication and readiness

Introduce a common provider readiness representation.

```ts
type CliProviderState =
    | "not_installed"
    | "unavailable"
    | "incompatible"
    | "signed_out"
    | "ready"
    | "rate_limited";
```

Runtime eligibility must check all of the following.

1. The provider is enabled.
2. CLI support is enabled for the installation.
3. The companion is available and compatible.
4. The requested CLI is installed and authenticated.

All users can use configured models through bots they can access. Only the super admin manages connections. Preserve usage attribution and cancel active requests if the provider is disabled or removed.

Use a short-lived readiness cache to avoid checking the CLI process on every model-selection read. Invalidate it on manual refresh, provider changes, authentication failures and changes to installation eligibility.

### 6.5 Catalog synchronisation

Reuse the existing provider synchronisation and `upsertHarnessModels` paths.

CLI models must meet these requirements.

- Remain associated with their existing provider row.
- Retain stable database IDs between synchronisations.
- Record supported context lengths where known.
- Advertise tool support only after the driver passes its compatibility tests.
- Set `free` to false.
- Avoid unsupported generation settings.

Keep the last successful catalog if the companion is temporarily offline or authentication expires. Mark a model unavailable only after a successful authoritative catalog refresh confirms its removal.

### 6.6 Candidate resolution and fallbacks

Preserve Cobble's existing model precedence.

```text
Workspace bot selection
        ↓
Bot selection
        ↓
Installation default
```

CLI models may be explicitly selected as the primary model or as named fallback models.

```text
Primary          Claude Code / Sonnet
Fallback 1       Codex / selected model
Fallback 2       OpenRouter / selected model
```

Never include CLI models in automatic free model ranking.

If a CLI provider becomes unavailable, respect existing fallback configuration, including whether automatic fallback is enabled.

A paid API provider can only be used as a fallback when the applicable existing configuration permits it. Display a warning in the model settings when a subscription-backed primary has a paid API fallback.

## 7. Phase five: Preserve Cobble's bot behaviour

### 7.1 Message serialisation

Create a shared CLI transcript serialiser that represents system instructions, user messages, assistant text, previous assistant tool calls, tool results and their associated IDs, and the current available tool definitions.

Use explicit role boundaries and encode message content as data.

Preserve the harness's existing context fitting, message preparation, transcript trimming and tool-result handling. Include the CLI-specific instructions and tool representation in context-budget estimates. Avoid silently truncating messages to satisfy CLI input limits.

### 7.2 Tool execution

All model-generated tool requests must return through the existing `runTextLoop` and `runToolCall` machinery.

Preserve the following behaviour.

- Zod argument validation.
- Per-tool timeouts.
- Deferred tool loading.
- Tool-use tracing.
- Maximum tool steps.
- Repetition and loop protections.
- Final answer review.
- Closing tool semantics.
- Crew management permissions.
- Human authorisation requirements for sensitive operations.

A CLI-generated response must never directly create or modify Cobble records.

Unknown tools and malformed arguments are handled through the existing validation and recovery behaviour. Invalid structured response envelopes become provider errors.

### 7.3 Plan mode

CLI-backed bots must obey the same Plan mode rules as every other bot.

- Continue using `gatePlanModeTools`.
- Preserve the existing restriction on deferred tool loading.
- Keep write operations blocked.
- Preserve restrictions on `send_reply` work scheduling.
- Retain Plan mode when answering question cards.
- Prevent native CLI operations from bypassing these restrictions.

Include explicit regression tests for attempted writes in Plan mode.

### 7.4 All text workloads

Support the selected CLI provider throughout the text harness.

| Workload | Expected behaviour |
|---|---|
| Conversation replies | Existing reply loop |
| Bot tasks | Existing task loop |
| Delegated work | Existing task loop and crew permissions |
| Routines | Scheduled execution |
| Hooks | Existing hook rules |
| Session naming | Plain text or existing structured response |
| Session summaries | Existing summary handling |
| Carry-over sessions | Existing conversation rollover |
| Memory processing | Existing text-generation path |
| Model reviews | Existing review behaviour |
| Plans and questions | Existing closing tools |

Audit direct text generation callers to ensure they all use the provider adapter and carry the appropriate user and usage attribution.

Avoid introducing special CLI-only paths in bot reply and task execution.

### 7.5 Media handling

Keep CLI models text-only for the first release.

Use Cobble's existing message preparation to convert images, audio and video into readable content through configured media harnesses. Retain existing behaviour when no compatible media model is configured.

Native multimodal CLI support can be implemented separately after the text integration is stable.

### 7.6 Session management

Use stateless model turns initially.

Cobble sends the prepared transcript on every turn, and the CLI does not maintain an independent conversation history.

This preserves session rollover, session deletion, switching providers during a conversation, per-user memory boundaries, Retry and Run again, context trimming, and backup and restore behaviour.

Measure the extra inference cost and process startup latency.

A later optimisation may introduce CLI session reuse with explicit invalidation when the model, transcript, instructions, tool set or conversation changes. Rakazo's session reuse is a useful reference for that work.

## 8. Phase six: Authentication and settings interface

### 8.1 Provider selection

Extend the existing Settings → Models provider form. Group provider choices by connection type.

```text
Add provider

API providers
  OpenRouter
  OpenAI
  Google
  ...
  Custom

CLI providers
  Claude Code
  Codex
```

Use the existing twui components, typography, spacing and theme tokens.

CLI providers should remain discoverable when the companion is unavailable, with an explanation of how to enable support.

### 8.2 CLI provider form

Selecting Claude Code or Codex replaces irrelevant API configuration fields with CLI-specific information.

```text
Claude Code

Name
[ Claude Code                            ]

Connection
  Installed                         ✓
  Authentication                    Signed in
  CLI version                       2.x.x
  Available models                  3

[ Check connection ]  [ Refresh models ]

Enabled                             [ on ]

                              [ Save ]
```

Hide the API address, API key, API key clearing, HTTP endpoint configuration and unsupported model parameters for CLI providers.

Display provider status using text and the existing status components. Preserve Cobble's brand and bot colour rules.

### 8.3 Sign-in instructions

When a CLI is installed but signed out, provide a copyable command using the actual companion container name.

**Claude Code**

```bash
docker exec -it cobble-cli-providers claude auth login
```

**Codex**

```bash
docker exec -it cobble-cli-providers codex login --device-auth
```

Verify both commands against pinned versions and document the supported headless alternatives where required.

After signing in, the user selects **Check connection** and Cobble verifies the status and refreshes the available models. Provide equivalent official sign-out instructions.

Cobble must never ask the user to paste a subscription access token, browser cookie or authentication file into its settings.

### 8.4 Settings APIs

Extend the existing harness administration APIs with super-admin-only endpoints.

| Endpoint | Purpose |
|---|---|
| `GET /api/admin/harness/cli-status` | Companion and CLI readiness |
| `POST /api/admin/harness/test-cli-provider` | Explicit, potentially billable generation test |
| Existing `save-provider` | Save provider configuration |
| Existing `sync-provider` | Refresh model catalog |
| Existing `delete-provider` | Remove Cobble provider configuration |

A connection check verifies installation and authentication without performing inference.

An explicit model test must explain that it may consume provider allowance.

Deleting a provider removes its Cobble configuration and follows existing model-setting cleanup rules. It does not sign the user out of the official CLI.

### 8.5 Model picker integration

CLI models should appear in the existing model selection interfaces.

```text
Claude Code
  Sonnet
  Opus
  Haiku

Codex
  Available account models

OpenRouter
  ...
```

Use the actual available catalog. Display the provider name and a CLI indicator. Do not mark the models as free.

Support selection from the following interfaces.

- Installation-wide model settings.
- Individual bot settings.
- Workspace bot settings.
- Conversation Models modal.
- Fallback model selection.
- Guided setup when CLI support is installed.

Load CLI status only when the relevant settings interface opens. Preserve the current lightweight conversation page props and model catalog caching behaviour.

## 9. Phase seven: Reliability, usage and diagnostics

### 9.1 Error translation

Translate CLI-specific errors into Cobble's existing `HarnessError` system.

| Failure | Behaviour |
|---|---|
| Container unavailable | Report unavailable and allow configured fallback |
| CLI missing | Actionable installation error |
| Unsupported CLI version | Request companion update |
| Signed out | Request sign-in |
| Expired authentication | Refresh readiness and request sign-in if necessary |
| Subscription limit reached | Apply cooldown using the reported reset time |
| Model unavailable | Try configured fallback |
| Context exceeded | Existing context recovery |
| Invalid structured output | Bounded retry, then fallback |
| Process timeout | Terminate and report retryable failure |
| User cancellation | Stop immediately without fallback |
| Native capability violation | Terminate and disable that driver until rechecked |
| Provider disabled during inference | Cancel active CLI work |

Use existing cooldown and candidate selection mechanisms wherever possible. Do not retry indefinitely when the user needs to sign in or change configuration.

### 9.2 Usage recording

Reuse Cobble's existing token usage and model failure recording.

Record provider and model, user, bot, workspace, session and job attribution, input and output tokens when reported, cached tokens when reported, duration, retry and fallback information, and provider errors.

Subscription usage does not imply a known monetary cost.

Record unknown token counts and costs as unknown where supported. Avoid inventing usage or displaying subscription-backed requests as free API calls.

If an existing reporting field cannot distinguish unknown cost from zero cost, update its reporting representation and tests.

### 9.3 Diagnostics and logging

Include sanitised CLI diagnostics in existing model failure logs and bot traces.

Useful diagnostic fields include CLI provider kind, CLI version, selected model, process duration, exit status, failure classification, request ID and queue wait time.

Do not log raw CLI output, authentication information, environment contents or complete command lines.

Reuse existing provider-error redaction utilities and extend them for CLI-specific output formats.

### 9.4 Cancellation and recovery

Connect the existing abort signal through the adapter, companion client and process manager.

Stopping a bot must complete all five steps.

1. Cancel any queued CLI request.
2. Terminate an active CLI process and its descendants.
3. Prevent additional tool calls from that request.
4. Prevent fallback generation after explicit cancellation.
5. Return the bot to its existing stopped state and release temporary resources and concurrency slots.

On companion restart, fail interrupted requests cleanly and allow Cobble's existing job recovery mechanisms to determine subsequent behaviour.

## 10. Phase eight: Security and isolation

### Required invariants

- CLI authentication is available only to the companion container.
- Bot computers cannot access the CLI control socket or authentication storage.
- The companion cannot access Cobble's database or Docker socket.
- The application sends model inputs through a fixed, validated protocol.
- Users cannot specify arbitrary CLI arguments or executable paths.
- Native CLI execution capabilities remain disabled.
- Every Cobble tool call passes through existing permissions.
- Only the super admin can manage authentication.
- Credentials are excluded from Cobble backups and exported diagnostics.
- The companion never inherits Cobble's complete environment.

Use separate runtime directories and configuration for Claude Code and Codex.

Keep authentication directories persistent, with restrictive filesystem permissions. Keep temporary request directories disposable.

Treat CLI upgrades as compatibility changes. A version outside the tested range must produce a visible compatibility warning and remain unavailable until verified.

Review the official provider authentication requirements before release, including [Anthropic's usage conditions](https://code.claude.com/docs/en/legal-and-compliance) and [OpenAI's Codex authentication documentation](https://developers.openai.com/codex/auth/).

## 11. Phase nine: Testing

### 11.1 Automated tests

Use Bun's existing testing framework and colocated tests.

Implement fake CLI executables to simulate each driver's behaviour without requiring real credentials or paid inference in CI.

#### Driver tests

- Authentication status parsing and CLI version detection.
- Valid structured output, plain text responses and multiple tool calls.
- Corrupt JSON and incomplete output.
- Native tool events.
- Authentication errors, model availability errors and rate-limit reporting.
- Unresponsive processes and large input and output.
- Cancellation and child process cleanup.

#### Harness tests

- Existing HTTP providers continue to resolve.
- CLI providers require no HTTP base URL or saved API key.
- CLI providers cannot receive HTTP credentials.
- Unsupported harness operations are rejected.
- CLI models are excluded from automatic free picks.
- Explicit primary and fallback choices work.
- Workspace and bot model overrides work.
- Existing cooldown behaviour remains intact.
- Provider switching preserves history.
- Media preparation follows existing text-only model behaviour.

#### Bot behaviour tests

- Successful `send_reply`, multiple tool steps and deferred tool loading.
- Plan mode restrictions and crew management authorisation.
- Question cards and task completion.
- Routine and hook execution.
- Session naming and summaries.
- Reply review.
- Stop, retry and Run again.
- Usage attribution.

#### Access tests

- Only the super admin can configure CLI providers.
- Adding another user leaves inference available.
- Queued and running CLI requests respect provider disablement.
- Non-super-admin requests cannot inspect provider status or test models.
- Restoring a multi-user database preserves access to enabled, authenticated providers.
- CLI authentication data never appears in API responses.

#### Installation tests

Extend the existing installer test approach to cover the following scenarios.

- Fresh installation without CLI support.
- Fresh installation with CLI support.
- Enabling the companion on an existing deployment.
- Updates preserving authentication.
- Disabling the companion.
- Missing companion image.
- Socket permissions.
- SELinux mount options.
- Companion compatibility mismatch.
- Installation rollback.

### 11.2 Real-provider acceptance tests

Perform a separate opt-in smoke test using authenticated Claude Code and Codex accounts. Repeat the following steps for each provider.

1. Sign in through the official CLI.
2. Add the provider to Cobble.
3. Refresh its model listing.
4. Assign a model to an existing bot.
5. Send an ordinary message.
6. Request a task requiring a Cobble tool.
7. Complete a multi-step computer-assisted task through Cobble's computer tools.
8. Ask a question in Plan mode.
9. Execute a scheduled routine.
10. Generate a session summary.
11. Stop a running generation.
12. Switch the bot back to an HTTP provider.
13. Confirm conversation continuity.
14. Restart both containers and confirm authentication persists.
15. Sign out and confirm the configured fallback behaviour.

Record real latency, process startup overhead, token consumption and structured tool-call reliability.

### 11.3 Project verification

Run the existing required checks.

```bash
bun run typecheck
bun run test
```

Run the production build and bundle budget check.

```bash
NODE_ENV=production bunx bunext build
bun run check:bundle
```

Verify the companion independently, including its Docker build and both supported processor architectures.

Ensure the CLI implementation introduces no server-only dependencies into browser bundles.

## 12. Phase ten: Release and rollout

### 12.1 Release infrastructure

Extend the existing release workflow to publish an additional multi-architecture companion image.

```text
ghcr.io/moduletrace/cobble-cli-providers:<version>
```

Support Linux AMD64 and ARM64, subject to successful official CLI installation and smoke tests on each architecture.

Keep the companion protocol version independent of the application version so compatibility can be checked explicitly.

Release verification must cover the application image, companion image, existing computer image compatibility, fresh installation, upgrades from installations without CLI providers, upgrades with saved authentication and companion unavailability during application startup.

### 12.2 Documentation

Update the project documentation with the following topics.

- What CLI providers are.
- Subscription and API billing differences.
- Shared account usage and management permissions.
- Optional installation instructions.
- Claude Code and Codex authentication.
- Selecting CLI models and configuring fallbacks.
- Rate limits and cooldowns.
- Troubleshooting authentication.
- Updating the companion.
- Signing out and removing credentials.
- Backup and restore behaviour.
- Security and isolation boundaries.

Update `AGENTS.md` to document the new provider architecture, companion service and invariants for future development.

### 12.3 Rollout strategy

Release CLI providers as an opt-in experimental capability initially.

Existing installations should experience no change unless the companion is enabled and a CLI model is selected.

If a regression is discovered, disable the affected driver, preserve existing model selections and authentication, allow configured fallback providers to continue and keep all existing HTTP provider functionality available.

## 13. Implementation milestones

| Milestone | Deliverable | Estimated effort |
|---|---|---:|
| M1 | Claude Code and Codex feasibility prototypes | 1–2 days |
| M2 | Companion service, protocol and process management | 1–2 days |
| M3 | Production Claude Code driver | 1–2 days |
| M4 | Production Codex driver | 1–2 days |
| M5 | Harness registry, configuration and catalog | 1–2 days |
| M6 | Tool-loop integration and behaviour verification | 2–3 days |
| M7 | Provider settings and authentication UI | 1–2 days |
| M8 | Installer, Docker packaging and release workflow | 1–2 days |
| M9 | Usage, diagnostics, regression testing and documentation | 2–3 days |
| | **Estimated total** | **11–20 engineering days** |

The estimate assumes structured response integration passes the first milestone. A private MCP bridge, if required, would add approximately 3–5 engineering days and require its own security and compatibility review.

### Recommended implementation order

```text
M1  Feasibility prototypes
 │
 ▼
M2  Companion runtime
 │
 ▼
M3  Claude Code driver
 │
 ▼
M5  Minimum harness integration
 │
 ▼
M6  First real Cobble bot reply
 │
 ├── M4  Codex driver
 ├── M7  Settings interface
 └── M8  Installation and packaging
          │
          ▼
     M9  Verification and release
```

Prioritise the first complete Claude Code integration before expanding the UI or investing in additional providers.

## 14. Definition of done

The feature is complete when a user can do all of the following.

- [ ] Install Cobble with optional CLI provider support.
- [ ] Authenticate Claude Code through its official CLI.
- [ ] Authenticate Codex through its official CLI.
- [ ] See installed providers and their connection status in Settings.
- [ ] Select available CLI models through existing model pickers.
- [ ] Assign different CLI models to different bots and workspaces.
- [ ] Run conversations, tasks, routines and summaries through those models.
- [ ] Use existing Cobble tools and computers without granting the CLIs independent control.
- [ ] Use Plan mode with the same restrictions as API-backed models.
- [ ] Configure fallback chains across CLI and HTTP providers.
- [ ] Stop running CLI-backed bots reliably.
- [ ] Switch providers without losing conversation history.
- [ ] See accurate available usage data and actionable failures.
- [ ] Restart and upgrade Cobble without losing CLI authentication.
- [ ] Disable CLI support without affecting existing HTTP providers.

All automated verification must pass, both providers must pass authenticated acceptance testing, and the server must restrict provider management to the super admin.

## 15. Future extensions

Keep the following outside the initial release while preserving architectural support for them.

- OpenCode.
- Gemini CLI.
- GitHub Copilot CLI.
- Additional compatible CLI providers.
- Per-user CLI authentication for shared installations.
- In-app authentication flows.
- Native multimodal inputs.
- Persistent CLI sessions and prompt-cache optimisation.
- Configurable per-provider concurrency.
- Provider allowance and reset-time displays where officially available.
- Remote companion deployments.
- A separate autonomous coding runtime for explicitly delegated coding work.

The long-term objective is for a new CLI provider to require only a driver, a provider preset, capability declarations and compatibility tests. Cobble's bot execution, permissions, model selection and conversation management should remain reusable across every provider.
