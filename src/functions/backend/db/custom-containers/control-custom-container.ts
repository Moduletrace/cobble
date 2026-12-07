import BunSQLite from "@moduletrace/bun-sqlite";
import dockerRequest from "@/src/functions/backend/docker/docker-request";
import inspectCustomContainer from "@/src/functions/backend/docker/inspect-custom-container";
import removeDockerContainer from "@/src/functions/backend/docker/remove-docker-container";
import { AppData } from "@/src/data/app-data";
import AppError from "@/src/utils/app-error";
import { customContainerName } from "@/src/utils/custom-container-config";
import assertContainerManager from "./assert-container-manager";
import customContainerStatus from "./custom-container-status";
import { grabCustomContainer } from "./grab-custom-containers";
import provisionCustomContainer, { ProvisioningContainers } from "./provision-custom-container";
import removeOldContainerImages from "./remove-old-container-images";

type Params = {
    user_id: number | string;
    container_id: number | string;
    /**
     * `start` / `stop` turn it on or off and keep it that way; `restart`
     * stops and starts the same container (its files stay); `recreate`
     * pulls the image again (or builds its Dockerfile from nothing) and makes it anew (its volumes stay);
     * `delete` removes the container and the row, keeping its data folder.
     */
    action: "start" | "stop" | "restart" | "recreate" | "delete";
};

/**
 * One of the super admin's actions on a custom container. A container
 * docker lost is set up again for start and restart. Returns what it did.
 */
export default async function controlCustomContainer({ user_id, container_id, action }: Params) {
    await assertContainerManager({ user_id });

    const { data, row, view } = await grabCustomContainer({ container_id });
    const id = Number(row.id);

    if (ProvisioningContainers.has(id) && action != "delete") {
        throw new AppError(`${view.name} is being set up. Try again once it's done.`);
    }

    const docker_name = customContainerName({ slug: data.slug });

    if (action == "delete") {
        await removeDockerContainer({ container: docker_name }).catch(() => {});

        if (data.source == "dockerfile") await removeOldContainerImages({ slug: data.slug });

        if (row.container_id) {
            await BunSQLite.sql({ sql: `DELETE FROM containers WHERE id = ?`, values: [Number(row.container_id)] });
        }

        await BunSQLite.sql({ sql: `DELETE FROM infra_proposals WHERE kind = 'container' AND target_id = ? AND status = 'pending'`, values: [id] });
        await BunSQLite.sql({ sql: `DELETE FROM custom_containers WHERE id = ?`, values: [id] });

        return `${view.name} was removed. Its data folder was kept.`;
    }

    if (action == "recreate") {
        await BunSQLite.sql({ sql: `UPDATE custom_containers SET enabled = 1 WHERE id = ?`, values: [id] });
        provisionCustomContainer({ container_id: id, pull: true });

        return data.source == "dockerfile"
            ? `${view.name} is being built again from its Dockerfile and recreated.`
            : `${view.name} is being pulled again and recreated.`;
    }

    await BunSQLite.sql({
        sql: `UPDATE custom_containers SET enabled = ?, updated_at = ? WHERE id = ?`,
        values: [action == "stop" ? 0 : 1, Date.now(), id],
    });

    const state = await inspectCustomContainer({ container: docker_name });

    if (!state) {
        if (action == "stop") {
            await recordState({ id, status: "stopped" });
            return `${view.name} is stopped.`;
        }

        provisionCustomContainer({ container_id: id });
        return `${view.name}'s container was gone, so it is being set up again.`;
    }

    const base = `/containers/${encodeURIComponent(docker_name)}`;

    if (action == "stop" || action == "restart") {
        const stopped = await dockerRequest({ method: "POST", path: `${base}/stop`, query: { t: AppData.ComputerStopTimeoutSeconds } });

        if (!stopped.ok && stopped.status != 304) throw new AppError(`Docker couldn't stop it: ${stopped.message}`);
    }

    if (action == "start" || action == "restart") {
        const started = await dockerRequest({ method: "POST", path: `${base}/start` });

        if (!started.ok && started.status != 304) throw new AppError(`Docker couldn't start it: ${started.message}`);
    }

    const after = await inspectCustomContainer({ container: docker_name });

    await recordState({
        id,
        status: action == "stop" ? "stopped" : customContainerStatus({ state: after }),
        ip_address: after?.ip_address,
        started_at: after?.started_at,
        restart_count: action == "restart" ? view.restart_count + 1 : undefined,
    });

    return action == "stop" ? `${view.name} is stopped.` : action == "start" ? `${view.name} is started.` : `${view.name} was restarted.`;
}

async function recordState({
    id,
    status,
    ip_address,
    started_at,
    restart_count,
}: {
    id: number;
    status: string;
    ip_address?: string | null;
    started_at?: number | null;
    restart_count?: number;
}) {
    await BunSQLite.sql({
        sql: `UPDATE custom_containers SET status = ?, ip_address = COALESCE(?, ip_address), started_at = COALESCE(?, started_at),
            restart_count = COALESCE(?, restart_count), last_error = NULL, checked_at = ? WHERE id = ?`,
        values: [status, ip_address || null, started_at || null, restart_count ?? null, Date.now(), id],
    });
}
