import computerRunDirs from "./computer-work-dirs";
import { hookRunnerDirs } from "./hook-runner-paths";

type Params = {
    bot_id: number | string;
    /**
     * `coordinator`: its folder is `bots/<id>` in the computer's workspace,
     * a worker's is `/home/cb-<id>/workspace`.
     */
    bot_kind?: string | null;
    /**
     * The hook's owner: the runner looks in their folder (`users/<user>`)
     * first.
     */
    user_id: number | string;
    runner_dir?: string | null;
};

/**
 * The absolute folder a hook's runner starts in, as the bot's account sees
 * it, the same way `syncHookRunners` works it out (`hookRunnerDirs`): the
 * owner's folder (the run's `~`) first, else the bot's folder, written as
 * "A, else B" so a card or a bot reading only "whatsapp" knows where it
 * looks. Null when the folder would be refused (absolute, `~`, climbing
 * out), so the caller shows what was given instead.
 */
export default function hookRunnerStartPath({ bot_id, bot_kind, user_id, runner_dir }: Params) {
    try {
        const dirs = computerRunDirs({ bot_id, bot_kind, user_id });

        return hookRunnerDirs({ dirs, runner_dir }).join(", else ");
    } catch {
        return null;
    }
}
