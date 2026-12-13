# Claude Code and Codex in Cobble

Only the super admin manages CLI connections. Everyone can use the configured
models through bots they can access. Each CLI provider is one subscription
account, shared across the installation, so all users and scheduled work
consume that account's allowance.

You can add the same CLI more than once: **Add a provider**, pick Claude Code
or Codex again, and sign in with another account. Each one is its own
provider, with its own models, queue and usage limit, so two accounts work at
the same time, and a rate limit rests only the account that hit it. Name them
so you can tell them apart (left empty, the second is numbered). To fall back
from one account to another, add the second account's model as a backup of
the first's under **Text**.
Cobble starts a fresh CLI process for each text model turn.
A bot can use the model without having a computer. Existing media providers
continue to handle images, audio and video.

## Try it from source

For the regular development database, set `COBBLE_DEV_CLI=1` in `.env.local`
and run `bun run dev`. This binds Cobble to localhost and reuses the running
development companion or starts one if needed.

For a separate database on Linux with Bun and Docker, run `bun run dev:cli`. Use the same user who runs Cobble, with access
to Docker. This builds the companion, creates a temporary private socket and
starts a separate test install at **http://127.0.0.1:7327**. Create the first
super admin there. Its database, files and session keys persist in the
ignored `.cli-dev/` directory. It does not import the usual install's users
or provider settings. Use a private browser window to avoid sharing cookies
with another localhost install. The helper uses the container's default
UID 1000 for the socket. It stops the companion on exit. The Docker volume
`cobble-cli-dev-auth` retains sign-ins between runs. Run
`bun run dev:cli --check` to check the Docker setup without starting Cobble.

## Install or update

For a release with a matching companion image, use the usual installer with
`--cli-providers`. On an existing install, keep the same home and data directory.
Subsequent updates remember the choice. The installer pulls the companion
with the same version tag as Cobble. To use local images before publication,
build both from the repository root and use the installer on a separate test host.

```sh
docker build -t cobble:local .
docker build -f cli-providers/Dockerfile -t cobble-cli-providers:local .
sudo env COBBLE_CLI_IMAGE=cobble-cli-providers bash install.sh --image cobble --version local --no-pull --cli-providers
```

The installer manages a single app and companion per Docker host.
Do not run the dev helper alongside an installed companion.

## Connect a provider

1. Open **Settings → Models → Add a provider**. Select **Claude Code (CLI)**
   or **OpenAI Codex (CLI)**.
2. Choose **Connect**, open the confirmation link in a new tab and finish
   signing in with the provider. Enter the one-time device code on the OpenAI
   page for Codex. If Claude displays a confirmation code, return to the
   form and enter it there. Never submit API keys, tokens or passwords here.
3. Cobble checks for completion automatically. **Check connection** verifies
   the current login without sending a generation request. Save to refresh models.
4. Edit the provider and check the connection again. The **Test** buttons
   send a short prompt to a saved model and can consume your allowance.
5. Pick the model under **Text** in the default, bot or workspace model
   settings. Try a short message and a tool request. Check the message
   details for the model, tool calls and reported tokens.

Codex uses the visible entries from its CLI model catalog. Claude Code has
no command that lists models, so the companion ships its own list for the
Claude Code version it installs (`cli-providers/claude-catalog.ts`): the
current models by full ID (`claude-opus-5-5`, `claude-sonnet-5-5`,
`claude-fable-5-2`, ...), their `[1m]` long-context variants and the aliases
`sonnet,opus,haiku`. Each carries its context window where it is known; any
other ID runs at 200,000 tokens. The list changes with the companion image,
and the hourly model sync picks it up, so there is nothing to schedule.
A listed model may be unavailable on your plan: use **Test** to check one.
For a different list, set `COBBLE_CLAUDE_MODELS` or `COBBLE_CODEX_MODELS`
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
tools through the normal permission and Plan mode checks.

Cobble backups exclude the login volume. A restore on another host requires
sign-in. A restore on the same host retains the existing container login.
Sign out before transferring a host to a different owner. Each added account
signs in to a folder of its own in that volume (`accounts/<cli>/<account>`),
and deleting its provider deletes that folder and its sign-in. A provider
added before accounts existed uses the CLI's default login, which deleting
it leaves in place: to sign it out, edit the provider, choose **Check
connection**, then **Sign out**.

Run the installer with `--no-cli-providers` to disable the companion while
keeping logins. Re-enable with `--cli-providers`. A plain uninstall keeps the
login volume; `--uninstall --purge` deletes it with everything else.

## Verification

Run `bun test cli-providers` for offline checks and
`bun scripts/cli-providers/integration.ts` for a disposable database, real
Unix socket and fake CLIs exercising the full text loop. See the
[probe notes](../scripts/cli-providers/README.md) for live results and limits.
