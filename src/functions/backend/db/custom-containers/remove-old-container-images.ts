import dockerRequest from "@/src/functions/backend/docker/docker-request";
import { customContainerName } from "@/src/utils/custom-container-config";

type Params = {
    slug: string;
    /** The tag it runs now; empty to remove them all (a deleted container). */
    keep?: string;
};

/**
 * Removes the images the app built for a container's earlier Dockerfiles
 * (`cobble-container-<slug>:<hash>`), so every edit doesn't leave one on
 * the host. Best effort: docker refuses what a container still runs.
 */
export default async function removeOldContainerImages({ slug, keep }: Params) {
    const repository = customContainerName({ slug });
    const listed = await dockerRequest<{ Id: string; RepoTags?: string[] | null }[]>({
        path: `/images/json`,
        query: { filters: JSON.stringify({ reference: [repository] }) },
    }).catch(() => null);

    for (const image of listed?.data || []) {
        const tags = (image.RepoTags || []).filter((tag) => tag.startsWith(`${repository}:`));

        if (!tags.length || tags.includes(keep || "")) continue;

        for (const tag of tags) {
            await dockerRequest({ method: "DELETE", path: `/images/${encodeURIComponent(tag)}` }).catch(() => null);
        }
    }
}
