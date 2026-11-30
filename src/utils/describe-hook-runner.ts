import type { BotHookWithNames } from "@/src/types";
import hookRunnerStartPath from "./hook-runner-start-path";
import hookRunnerState from "./hook-runner-state";

type Params = {
    hook: BotHookWithNames;
};

/**
 * A hook's runner as a bot reads it, from what the last check stored
 * (`syncHookRunners`): the command, the folder it starts in (the owner's
 * `~` first, else the bot's folder), whether it is up, and when it
 * isn't, why the check failed. Empty when the hook keeps no runner.
 *
 * A failed check says the fix is the runner itself, through a proposal:
 * a bot that only saw "down" started the process by hand, which lasted
 * until the computer restarted, and never learned the folder was wrong.
 */
export default function describeHookRunner({ hook }: Params) {
    const state = hookRunnerState({ hook });

    if (!state.configured) return "";

    const folder = hook.bot_id && hook.user_id
        ? hookRunnerStartPath({
              bot_id: hook.bot_id,
              bot_kind: hook.bot_kind,
              user_id: hook.user_id,
              runner_dir: hook.runner_dir,
          })
        : null;
    const where = [
        folder
            ? `starts in ${folder} (runner_dir "${hook.runner_dir || ""}": your ~ first, else the bot's folder)`
            : `starts in ${hook.runner_dir ? `"${hook.runner_dir}" inside your ~ or the bot's folder` : "the bot's folder"}`,
        hook.runner_computer_id ? `on computer ${hook.runner_computer_id}` : "",
    ]
        .filter(Boolean)
        .join(" ");
    const checked = hook.runner_checked_at
        ? `last checked ${new Date(Number(hook.runner_checked_at)).toISOString()}`
        : "not checked yet";
    const runner = `runner \`${hook.runner_command}\` ${where}`;

    if (state.running) {
        const since = hook.runner_started_at ? ` since ${new Date(Number(hook.runner_started_at)).toISOString()}` : "";

        return `${runner}: running${since}, ${checked}`;
    }

    if (state.error) {
        return `${runner}: NOT RUNNING, the check failed (${checked}): ${state.error}. Fix the runner with propose_hook (runner_command, runner_dir); starting the process by hand lasts only until the computer restarts`;
    }

    return `${runner}: not running, ${checked}`;
}
