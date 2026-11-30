import computerRunDirs from "./computer-work-dirs";
import hookRunnerDir from "./hook-runner-paths";

type Params = {
    bot_id: number | string;
    /**
     * `coordinator`: its folder is `bots/<id>` in the computer's workspace,
     * a worker's is `/home/cb-<id>/workspace`.
     */
    bot_kind?: string | null;
    runner_dir?: string | null;
};

/**
 * The absolute folder a hook's runner starts in, as the bot's account sees
 * it, the same way `syncHookRunners` works it out: `runner_dir` is relative
 * to the bot's folder, which is not a run's `~` (that is `users/<user>`
 * inside it), so a card or a bot reading only "whatsapp" can't tell which
 * folder it means. Null when the folder would be refused (absolute, `~`,
 * climbing out), so the caller shows what was given instead.
 */
export default function hookRunnerStartPath({ bot_id, bot_kind, runner_dir }: Params) {
    try {
        const dirs = computerRunDirs({ bot_id, bot_kind, user_id: 0 });

        return hookRunnerDir({ dirs, runner_dir });
    } catch {
        return null;
    }
}
