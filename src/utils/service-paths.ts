import path from "node:path";
import { AppData } from "@/src/data/app-data";
import { ServiceBotDir, ServiceMainDir } from "@/src/dict/service-dict";
import AppError from "@/src/utils/app-error";
import type { ComputerRunDirs } from "@/src/utils/computer-work-dirs";
import { hookRunnerDirs } from "@/src/utils/hook-runner-paths";

type BaseParams = {
    /**
     * The bot's folders (`computerRunDirs`); null for a service of the
     * computer's main user.
     */
    bot_dirs: ComputerRunDirs | null;
    workspace_id?: number | string | null;
};

/**
 * Where a group of services keeps its keeper, state, envs and logs. A
 * bot's are in its own folder, one folder per place (its own chat, each
 * workspace), since each place's keeper runs with that place's groups and
 * must never take the others' services for ones it should stop. The main
 * user's are in the computer's workspace root.
 */
export function serviceBaseDir({ bot_dirs, workspace_id }: BaseParams) {
    if (!bot_dirs) return path.posix.join(AppData.ComputerWorkspaceDir, ServiceMainDir, "main");

    return path.posix.join(
        bot_dirs.bot_dir,
        ServiceBotDir,
        Number(workspace_id) > 0 ? `workspace-${Number(workspace_id)}` : "own",
    );
}

/**
 * One of a group's files (`keeper.py`, `desired.json`, `<id>.log`, ...).
 */
export function serviceFile({ file, ...params }: BaseParams & { file: string }) {
    return path.posix.join(serviceBaseDir(params), file);
}

/**
 * The folders a service may start in, in the order the keeper tries them.
 * A bot's service follows a hook runner's rules (`hookRunnerDirs`):
 * relative, inside the bot's folder, the user's own folder in it first.
 * The main user may start anywhere: an absolute path as it is, a relative
 * one from the computer's workspace root.
 */
export function serviceDirs({ bot_dirs, dir }: { bot_dirs: ComputerRunDirs | null; dir?: string | null }) {
    if (bot_dirs) return hookRunnerDirs({ dirs: bot_dirs, runner_dir: dir });

    const raw = (dir || "").trim();

    if (raw.includes("\0")) throw new AppError(`A service's folder can't hold a null byte.`);

    if (!raw) return [AppData.ComputerWorkspaceDir];

    if (raw.startsWith("~")) {
        return [path.posix.normalize(path.posix.join("/home/gem", raw.slice(1)))];
    }

    return [path.posix.resolve(AppData.ComputerWorkspaceDir, raw)];
}
