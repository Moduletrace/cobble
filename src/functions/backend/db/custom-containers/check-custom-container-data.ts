import BunSQLite from "@moduletrace/bun-sqlite";
import { AppData } from "@/src/data/app-data";
import type { CustomContainerData } from "@/src/schemas/custom-container-schema";
import AppError from "@/src/utils/app-error";
import {
    checkCustomContainerSlug,
    checkCustomContainerVolume,
    checkCustomContainerVolumeName,
    parsePublishedPort,
} from "@/src/utils/custom-container-specs";
import shellSplit from "@/src/utils/shell-split";
import assertContainerManager from "./assert-container-manager";
import resolveContainerEnv from "./resolve-container-env";

type Params = {
    user_id: number | string;
    data: CustomContainerData;
    /** The one it changes; none for a new one. */
    container_id?: number | string | null;
    /** A bot proposing it: the save on confirm checks who saves it. */
    skip_manager?: boolean;
    /**
     * A bot proposing it: an env not set yet is shown on the card, and
     * confirming waits for it.
     */
    skip_env?: boolean;
};

/**
 * Checks a custom container before it is saved: the super admin, a
 * hostname nothing else answers to, every env it names set in Settings >
 * Environment, a command that splits, paths inside
 * it for its volumes, ports to publish that don't clash, and room for
 * one more. Returns the data normalised. Throws why when it can't.
 */
export default async function checkCustomContainerData({ user_id, data, container_id, skip_manager, skip_env }: Params): Promise<CustomContainerData> {
    if (!skip_manager) await assertContainerManager({ user_id });

    const slug = checkCustomContainerSlug({ slug: data.slug });

    if (data.command) shellSplit({ text: data.command });

    if (data.source == "dockerfile" && !/^\s*FROM\s/im.test(data.dockerfile)) {
        throw new AppError(`Its Dockerfile needs a FROM line.`);
    }

    if (!skip_env) {
        const { missing } = await resolveContainerEnv({ refs: data.env });

        if (missing.length) {
            throw new AppError(`Set ${missing.join(", ")} in Settings > Environment (general) first: a container reads its env from there.`);
        }
    }

    const volumes = data.volumes.map((volume) => ({
        name: checkCustomContainerVolumeName({ name: volume.name }),
        target: checkCustomContainerVolume({ target: volume.target }),
    }));

    if (new Set(volumes.map((volume) => volume.name)).size != volumes.length) throw new AppError(`Two of its volumes have the same name.`);
    if (new Set(volumes.map((volume) => volume.target)).size != volumes.length) throw new AppError(`Two of its volumes are mounted at the same path.`);
    const ports = data.published_ports.map((spec) => parsePublishedPort({ spec }));
    const hosts = ports.map((port) => `${port.ip}:${port.host_port}/${port.protocol}`);

    if (new Set(hosts).size != hosts.length) throw new AppError(`Two of its published ports use the same host port.`);

    const others =
        (
            await BunSQLite.sql<{ id: number; slug: string; name: string; published_ports: string | null }>({
                sql: `SELECT id, slug, name, published_ports FROM custom_containers WHERE id != ?`,
                values: [Number(container_id) || 0],
            })
        ).payload || [];

    const same = others.find((other) => other.slug == slug);

    if (same) throw new AppError(`Container #${same.id} (${same.name}) already has the hostname ${slug}.`);

    for (const other of others) {
        let specs: string[] = [];

        try {
            specs = JSON.parse(other.published_ports || "[]");
        } catch {}

        const clash = specs
            .map((spec) => {
                try {
                    return parsePublishedPort({ spec });
                } catch {
                    return null;
                }
            })
            .find((port) => port && ports.some((mine) => mine.host_port == port.host_port && mine.protocol == port.protocol));

        if (clash) {
            throw new AppError(`Host port ${clash.host_port} is already published by ${other.name} (#${other.id}).`);
        }
    }

    if (!container_id && others.length >= AppData.CustomContainerMax) {
        throw new AppError(`There are already ${others.length} containers, the most one install holds.`);
    }

    return { ...data, slug, volumes, image: data.source == "dockerfile" ? "" : data.image, dockerfile: data.source == "dockerfile" ? data.dockerfile : "" };
}
