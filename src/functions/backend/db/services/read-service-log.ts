import { AppData } from "@/src/data/app-data";
import runComputerCommand from "@/src/functions/backend/computers/run-computer-command";
import computerNotReadyMessage from "@/src/utils/computer-not-ready-message";
import computerRunDirs from "@/src/utils/computer-work-dirs";
import redactSecrets from "@/src/utils/redact-secrets";
import { serviceFile } from "@/src/utils/service-paths";
import shellQuote from "@/src/utils/shell-quote";
import AppError from "@/src/utils/app-error";
import grabComputerTarget from "../computers/grab-computer-target";
import grabComputerEnvs from "../envs/grab-computer-envs";
import grabService from "./grab-service";

type Params = {
    service_id: number | string;
    /** How much of its end, at most `AppData.ServiceLogTailChars`. */
    chars?: number;
};

/**
 * The end of a service's log (its output since it was first started,
 * each start marked), read from the computer as the account it runs as,
 * with the values of the envs it gets redacted. Callers check who may
 * read it.
 */
export default async function readServiceLog({ service_id, chars = AppData.ServiceLogTailChars }: Params) {
    const service = await grabService({ service_id });
    const computer = await grabComputerTarget({ computer_id: service.computer_id });

    if (!computer) throw new AppError(`The computer has no container.`);
    if (computer.ready !== true) throw new AppError(computerNotReadyMessage(computer));
    if (computer.connection != "docker") throw new AppError(`Services run on Docker computers only.`);

    const bot_dirs = service.bot_id
        ? computerRunDirs({
              bot_id: service.bot_id,
              bot_kind: service.bot_kind,
              user_id: service.user_id || 0,
              workspace_id: service.workspace_id,
          })
        : null;
    const file = serviceFile({ bot_dirs, workspace_id: service.workspace_id, file: `${service.id}.log` });
    const limit = Math.max(200, Math.min(Number(chars) || AppData.ServiceLogTailChars, AppData.ServiceLogTailChars));
    const res = await runComputerCommand({
        computer,
        command: `if [ -f ${shellQuote({ text: file })} ]; then tail -c ${limit * 2} ${shellQuote({ text: file })}; fi`,
        timeout_ms: 20 * 1000,
        run_as: bot_dirs?.run_as || null,
    });
    const envs = await grabComputerEnvs({
        computer_id: service.computer_id,
        bot_id: service.bot_id,
        user_id: service.bot_id ? service.user_id : null,
        workspace_id: service.workspace_id,
    });

    return {
        service,
        log: redactSecrets({ text: res.output.slice(-limit), secrets: envs }),
    };
}
