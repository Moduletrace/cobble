import BunSQLite from "@moduletrace/bun-sqlite";
import { AppData } from "@/src/data/app-data";
import type { ServiceData } from "@/src/schemas/service-schema";
import AppError from "@/src/utils/app-error";
import computerRunDirs from "@/src/utils/computer-work-dirs";
import { serviceDirs } from "@/src/utils/service-paths";
import grabBotComputers from "../computers/grab-bot-computers";
import assertServiceManager from "./assert-service-manager";

type Params = {
    /** Who saves it. */
    user_id: number | string;
    data: ServiceData;
    /** The service it changes; none for a new one. */
    service_id?: number | string | null;
    /**
     * A bot proposing it: who may confirm it is the card's question, and
     * the save on confirm checks it.
     */
    skip_manager?: boolean;
};

/**
 * Checks a service before it is saved, from a form or a confirmed
 * proposal: who may save it (`assertServiceManager`), a Docker computer,
 * a bot that reaches that computer where it works, a folder its account
 * may start in, a health check that has what it needs, a name not taken
 * on that computer, and room on it. Returns the bot's kind. Throws why
 * when it can't.
 */
export default async function checkServiceData({ user_id, data, service_id, skip_manager }: Params) {
    const bot = data.bot_id
        ? (
              await BunSQLite.sql<{ id: number; kind: string | null; name: string }>({
                  sql: `SELECT id, kind, name FROM bots WHERE id = ?`,
                  values: [data.bot_id],
              })
          ).payload?.[0]
        : null;

    if (data.bot_id && !bot) throw new AppError(`Bot #${data.bot_id} doesn't exist.`);

    if (!skip_manager) await assertServiceManager({ user_id, main_user: !bot || bot.kind == "coordinator" });

    const computer = (
        await BunSQLite.sql<{ id: number; connection: string | null; name: string }>({
            sql: `SELECT id, connection, name FROM computers WHERE id = ?`,
            values: [data.computer_id],
        })
    ).payload?.[0];

    if (!computer) throw new AppError(`Computer #${data.computer_id} doesn't exist.`);

    if (computer.connection == "ssh") {
        throw new AppError(`${computer.name} is an SSH server: services run on Docker computers only.`);
    }

    if (bot) {
        const reachable = await grabBotComputers({ bot_id: bot.id, workspace_id: data.workspace_id });

        if (!reachable.some((item) => Number(item.id) == Number(computer.id))) {
            throw new AppError(
                `${bot.name} doesn't reach ${computer.name}${data.workspace_id ? " in that workspace" : ""}. Give it the computer first, or pick another.`,
            );
        }
    } else if (data.workspace_id) {
        throw new AppError(`A service of the computer's main user belongs to no workspace.`);
    }

    serviceDirs({
        bot_dirs: bot
            ? computerRunDirs({ bot_id: bot.id, bot_kind: bot.kind, user_id, workspace_id: data.workspace_id })
            : null,
        dir: data.dir,
    });

    if (data.health_check == "http" && !data.port && !/^https?:\/\//.test(data.health_target)) {
        throw new AppError(`An HTTP check needs the service's port, or a full URL to check.`);
    }

    if (data.health_check == "tcp" && !data.port && !/^\d+$/.test(data.health_target)) {
        throw new AppError(`A TCP check needs the service's port, or the port to check.`);
    }

    if (data.health_check == "tcp" && data.health_target && !/^\d+$/.test(data.health_target)) {
        throw new AppError(`A TCP check's target is a port number.`);
    }

    if (data.health_check == "command" && !data.health_target) {
        throw new AppError(`A command check needs the command to run.`);
    }

    const same = (
        await BunSQLite.sql<{ id: number }>({
            sql: `SELECT id FROM services WHERE computer_id = ? AND lower(trim(name)) = lower(trim(?)) AND id != ? LIMIT 1`,
            values: [computer.id, data.name, Number(service_id) || 0],
        })
    ).payload?.[0];

    if (same) throw new AppError(`${computer.name} already has a service called ${data.name} (#${same.id}).`);

    if (!service_id) {
        const count = (
            await BunSQLite.sql<{ count: number }>({
                sql: `SELECT COUNT(*) AS count FROM services WHERE computer_id = ?`,
                values: [computer.id],
            })
        ).payload?.[0]?.count;

        if (Number(count) >= AppData.ServiceMaxPerComputer) {
            throw new AppError(`${computer.name} already has ${count} services, the most one computer holds.`);
        }
    }

    return { bot_kind: bot?.kind || null };
}
