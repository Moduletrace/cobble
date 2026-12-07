import { SiteData } from "@/src/data/site-data";
import AppError from "@/src/utils/app-error";

/**
 * Hostnames a custom container may not take: the app's own, the
 * computers' prefix and names that mean something else on any network.
 */
const ReservedSlugs = new Set(["localhost", "host", "gateway", "docker", "host-docker-internal"]);

/**
 * Checks a custom container's slug, its hostname on the network:
 * lowercase letters, digits and dashes, starting with a letter, at most
 * 40 characters, and nothing the app or the computers already answer to.
 * Returns it trimmed.
 */
export function checkCustomContainerSlug({ slug }: { slug: string }) {
    const value = slug.trim();
    const site = SiteData["SiteSlug"];

    if (!/^[a-z][a-z0-9-]{0,38}[a-z0-9]$/.test(value)) {
        throw new AppError(
            `Its hostname takes lowercase letters, digits and dashes, starting with a letter and not ending with a dash (2 to 40 characters).`,
        );
    }

    if (ReservedSlugs.has(value) || value == site || value.startsWith(`${site}-`)) {
        throw new AppError(`"${value}" is taken by the app or its computers. Pick another hostname.`);
    }

    return value;
}

export type PublishedPort = {
    ip: string;
    host_port: number;
    container_port: number;
    protocol: "tcp" | "udp";
};

/**
 * Reads one published port, `[ip:]host_port:container_port[/udp]`. With
 * no ip it is published on the host's loopback only (127.0.0.1): putting
 * a database on every interface is a choice to write out.
 */
export function parsePublishedPort({ spec }: { spec: string }): PublishedPort {
    const matched = spec.trim().match(/^(?:(\d{1,3}(?:\.\d{1,3}){3}):)?(\d{1,5}):(\d{1,5})(?:\/(tcp|udp))?$/);

    if (!matched) {
        throw new AppError(`"${spec}" isn't a published port. Write host_port:container_port, e.g. 8080:80 (or 0.0.0.0:8080:80).`);
    }

    const host_port = Number(matched[2]);
    const container_port = Number(matched[3]);

    if (!host_port || host_port > 65535 || !container_port || container_port > 65535) {
        throw new AppError(`"${spec}" has a port outside 1 to 65535.`);
    }

    return {
        ip: matched[1] || "127.0.0.1",
        host_port,
        container_port,
        protocol: (matched[4] || "tcp") as "tcp" | "udp",
    };
}

/**
 * Checks a path a volume is kept at inside the container: absolute, no
 * `..`, not the container's root. Returns it normalised.
 */
export function checkCustomContainerVolume({ target }: { target: string }) {
    const value = target.trim().replace(/\/+$/, "");

    if (!value.startsWith("/") || value.split("/").includes("..") || value.includes("\0") || value == "") {
        throw new AppError(`"${target}" isn't a path inside the container. Give an absolute path, e.g. /var/lib/postgresql/data.`);
    }

    return value.replace(/\/+/g, "/");
}

/**
 * The name a volume gets when none is given (and rows from before
 * volumes had names): its path inside, as a folder name (`/var/lib/data`
 * is `var-lib-data`).
 */
export function customContainerVolumeName({ target }: { target: string }) {
    return target.replace(/^\/+/, "").replace(/[^a-zA-Z0-9._-]+/g, "-") || "root";
}

/**
 * Checks a volume's name, which is its folder under the container's own
 * data folder (`DATA_DIR/containers/<id>/<name>`): letters, digits, dots,
 * dashes and underscores, not starting with a dot. Returns it trimmed.
 */
export function checkCustomContainerVolumeName({ name }: { name: string }) {
    const value = name.trim();

    if (!/^[A-Za-z0-9_-][A-Za-z0-9._-]{0,62}$/.test(value)) {
        throw new AppError(`"${name}" can't be a volume's name. Use letters, digits, dots, dashes and underscores, e.g. pgdata.`);
    }

    return value;
}
