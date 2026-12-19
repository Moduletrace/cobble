# CLI providers in Cobble

Cobble can answer with a subscription you already pay for, through that
service's own command-line tool, run in a companion container:

| CLI | Signs in to | Sign-in |
| --- | --- | --- |
| Claude Code | a Claude Pro or Max plan | link, then a code to paste back |
| Codex | a ChatGPT plan | link and device code |
| OpenCode | its free models (no sign-in), GitHub Copilot or a ChatGPT plan | link and device code |
| Pi | a ChatGPT plan, GitHub Copilot or Google AI Ultra | link and device code, or a code to paste back |
| Qwen Code | a Qwen subscription (chat.qwen.ai Plus or Pro) | link and device code |
| MiniMax Code | a MiniMax plan, global or China | link and device code |
| Google Antigravity | a Google account | link, then the code or address to paste back |
| GitHub Copilot | a GitHub Copilot plan | link and device code |

OpenCode, Pi and MiniMax Code ask which one when you sign in (**Account
type**). Pi never offers Anthropic's subscription: its terms keep a Claude
plan to Claude Code.

**MiniMax Code, Antigravity and GitHub Copilot are not yet checked with a
signed-in account.** (Copilot's turns were checked against a local stand-in
model, and its sign-in shows a link and code.) Their sign-in works, and their tools are locked down (MiniMax's
removed by its config, Antigravity's every action denied), but no real turn
has run through them yet. Antigravity takes the prompt only as one command
argument, so a turn over about 120 KB is refused rather than cut.

Only the super admin manages CLI connections. Everyone can use the configured
models through bots they can access. Each CLI provider is one subscription
account, shared across the installation, so all users and scheduled work
consume that account's allowance.

You can add the same CLI more than once: **Add a provider**, pick it again,
and sign in with another account. Each one is its own
provider, with its own models, queue and usage limit, so two accounts work at
the same time, and a rate limit rests only the account that hit it. Name them
so you can tell them apart (left empty, the second is numbered). To fall back
from one account to another, add the second account's model as a backup of
the first's under **Text**.
When a visible chat opens or you change its text model, Cobble starts the
selected CLI in advance. OpenCode opens an empty ACP session and selects
the model. Other CLIs wait for input on stdin, except Antigravity, which
needs the prompt at launch. Warmup sends no chat content or model prompt.

Each process handles one turn. The companion prepares a replacement while
the chat is active and keeps at most two idle processes, one per account.
The chat renews its request every 45 seconds while visible. After 75 seconds
without a renewal the companion discards the idle process. When no matching
process is ready, the turn starts normally.
A bot can use the model without having a computer. Existing media providers
continue to handle images, audio and video.

## Try it from source

For the regular development database, set `COBBLE_DEV_CLI=1` in `.env.local`
and run `bun run dev`. This binds Cobble to localhost and reuses the running
development companion or starts one if needed. The companion image
(`cobble-cli-providers:local`) is built only when it is missing; after
changing the companion, rebuild it with `bun run build:cli`, as
`bun run build:computer` does for the computer image.

For a separate database on Linux with Bun and Docker, run `bun run dev:cli`. Use the same user who runs Cobble, with access
to Docker. This builds the companion image if it is missing, creates a temporary private socket and
starts a separate test install at **http://127.0.0.1:7327**. Create the first
super admin there. Its database, files and session keys persist in the
ignored `.cli-dev/` directory. It does not import the usual install's users
or provider settings. Use a private browser window to avoid sharing cookies
with another localhost install. The helper uses the container's default
UID 1000 for the socket. It stops the companion on exit. The Docker volume
`cobble-cli-dev-auth` retains sign-ins between runs. Run
`bun run dev:cli --check` to check the Docker setup without starting Cobble.

## Install or update

The installer sets the companion up by default, like the main computer, on
new installs and on updates alike. It pulls the companion with the same version
tag as Cobble; if that image can't be pulled, the app is installed without
CLI providers and the next run of the installer tries again. To use local images before publication,
build both from the repository root and use the installer on a separate test host.

```sh
docker build -t cobble:local .
docker build -f cli-providers/Dockerfile -t cobble-cli-providers:local .
sudo env COBBLE_CLI_IMAGE=cobble-cli-providers bash install.sh --image cobble --version local --no-pull --cli-providers
```

The installer manages a single app and companion per Docker host.
Do not run the dev helper alongside an installed companion.

## Connect a provider

1. Open **Settings → Models → Add a provider** and select the CLI. Where it
   reaches more than one service, pick the **Account type**.
2. Choose **Connect**, open the sign-in link in a new tab and finish signing
   in. Where Cobble shows a one-time code, enter it on that page. Where the
   page ends with a code, or on an address that doesn't load (Claude Code,
   Antigravity), paste it into the form. Never submit API keys, tokens or
   passwords here. Qwen Code and OpenCode sign in through their interactive
   screens, which the companion runs and answers for you. Qwen's sign-in
   server sometimes doesn't answer; the form then says the sign-in failed,
   and trying again later works.
3. Cobble checks for completion automatically. **Check connection** verifies
   the current login without sending a generation request. Save to refresh models.
4. Edit the provider and check the connection again. The **Test** buttons
   send a short prompt to a saved model and can consume your allowance.
5. Pick the model under **Text** in the default, bot or workspace model
   settings. Try a short message and a tool request. Check the message
   details for the model, tool calls and reported tokens.

**OpenCode Free** uses the display names OpenCode reports. Refresh models
to pick up a renamed model. Your selection stays linked to its model ID.
When OpenCode reports a free usage limit, Cobble treats it as HTTP 429,
even if the message also says that free models work in OpenCode. The
account rests while Cobble tries any configured backup on another provider.
Without a backup, the usual retry limits apply. Native tools stay disabled.

Codex, OpenCode, Pi and Antigravity list the models the account reaches
(Codex its visible entries, with their windows where the CLI states them).
Qwen Code and MiniMax Code ship a fixed list per companion release, like
Claude Code. GitHub Copilot lists the models its CLI version knows (from
`copilot help config`), which your plan may not all reach; it states no
window, so each runs at 128,000 tokens. The Copilot picker also offers
**Copilot Fusion Standard**, **High** and **Max**. These route each request
through Copilot using the selected effort level. For a custom model list use
`fusion-standard`, `fusion-high` or `fusion-max`. Cobble passes the tier per
call without changing the CLI default. Plan restrictions and credit charges
can apply even on Standard. Claude Code has
no command that lists models, so the companion ships its own list for the
Claude Code version it installs (`cli-providers/claude-catalog.ts`): the
current models by full ID (`claude-opus-5-5`, `claude-sonnet-5-5`,
`claude-fable-5-2`, ...), their `[1m]` long-context variants and the aliases
`sonnet,opus,haiku`. Each carries its context window where it is known; any
other ID runs at 200,000 tokens. The list changes with the companion image,
and the hourly model sync picks it up, so there is nothing to schedule.
A listed model may be unavailable on your plan: use **Test** to check one.
For a different list, set `COBBLE_CLAUDE_MODELS` or `COBBLE_CODEX_MODELS`
(the companion reads `CLAUDE_MODELS`, `CODEX_MODELS`, `OPENCODE_MODELS`,
`PI_MODELS`, `QWEN_MODELS`, `MINIMAX_MODELS`, `ANTIGRAVITY_MODELS` and
`COPILOT_MODELS`)
to comma-separated model IDs before launching dev or installing. On an existing
install edit the corresponding value in `install.conf`, rerun the installer
and sync the provider. Restore a removed model by adding its ID back and syncing.

## Usage and failures

The CLI authenticates and bills through the account you choose. Conversations,
task runs, hooks, scheduled routines and summaries can all consume allowance.
Each process receives the prepared transcript and tool definitions. Token
counts can include CLI overhead. Cobble does not infer a subscription price.
A paid API backup can incur separate charges. Select backups explicitly.
CLI models never join automatic free picks.

If the companion is unreachable, check `docker logs cobble-cli-providers`,
verify the CLI versions match the companion release and restart both
containers after updates. A signed-out provider needs a new login. For a
usage limit, wait for the account to reset or select another model. A failed
sync keeps the last successful catalog. Explicitly stopping a bot cancels its
request without invoking a backup.

## Storage, isolation and removal

The installed companion has its own home volume, `cobble-cli-auth`. Treat
the entire volume as sensitive. The official CLIs can keep their own state
there. The app mounts only the socket volume. The companion gets no Cobble
database, Docker socket or bot computer mounts. It needs outbound provider
connectivity. Native tools are restricted and Cobble validates model-requested
tools through the normal permission and Plan mode checks. OpenCode Free
lists only the read tool, which requires approval. The noninteractive CLI
rejects those requests automatically. The ACP client ends the turn on any
permission request or native tool call. Other OpenCode services, Pi, MiniMax
Code and GitHub Copilot remove all tools. Qwen Code lists its read-only
tools with a tool budget of zero. Antigravity denies every action. A turn
whose output shows a native tool is never accepted.

Cobble backups exclude the login volume. A restore on another host requires
sign-in. A restore on the same host retains the existing container login.
Sign out before transferring a host to a different owner. Each added account
signs in to a folder of its own in that volume (`accounts/<cli>/<account>`;
the newer CLIs have no default login, so every row is one),
and deleting its provider deletes that folder and its sign-in. A provider
added before accounts existed uses the CLI's default login, which deleting
it leaves in place: to sign it out, edit the provider, choose **Check
connection**, then **Sign out**.

Run the installer with `--no-cli-providers` to turn the companion off while
keeping logins; updates remember it. Turn it back on with `--cli-providers`. A plain uninstall keeps the
login volume; `--uninstall --purge` deletes it with everything else.

## Verification

Run `bun test cli-providers` for offline checks and
`bun scripts/cli-providers/integration.ts` for a disposable database, real
Unix socket and fake CLIs exercising the full text loop. See the
[probe notes](../scripts/cli-providers/README.md) for live results and limits.
