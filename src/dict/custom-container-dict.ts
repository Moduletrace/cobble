/**
 * A custom container: any image the app runs on its docker network
 * (`AppData.DockerNetworkName`) beside the computers, its slug its
 * hostname there, so a computer reaches it at `<slug>:<port>`. Bots never
 * work inside one; they use it (a database, a cache, an app).
 */

/**
 * Docker's own restart policy for it (`HostConfig.RestartPolicy`).
 * `unless-stopped` comes back after a crash and a host reboot but not
 * after Stop.
 */
export const CustomContainerRestartPolicies = [
    { title: "Unless stopped", value: "unless-stopped" },
    { title: "Always", value: "always" },
    { title: "On failure", value: "on-failure" },
    { title: "Never", value: "no" },
] as const;

export type CustomContainerRestartPolicy = (typeof CustomContainerRestartPolicies)[number]["value"];

/**
 * What the app last saw of it: docker's state (`ContainerStatuses`) plus
 * the app's own while it creates one (`creating`), one it couldn't set up
 * (`failed`) and one turned off (`stopped`).
 */
/**
 * Where a custom container's image comes from: pulled from a registry,
 * or built by the app from a Dockerfile saved with it.
 */
export const CustomContainerSources = [
    { title: "An image from a registry", value: "image" },
    { title: "A Dockerfile", value: "dockerfile" },
] as const;

export type CustomContainerSource = (typeof CustomContainerSources)[number]["value"];

export const CustomContainerStatuses = [
    { title: "Unknown", value: "unknown" },
    { title: "Creating", value: "creating" },
    { title: "Building", value: "building" },
    { title: "Starting", value: "starting" },
    { title: "Running", value: "running" },
    { title: "Unhealthy", value: "unhealthy" },
    { title: "Restarting", value: "restarting" },
    { title: "Exited", value: "exited" },
    { title: "Stopped", value: "stopped" },
    { title: "Failed", value: "failed" },
    { title: "Missing", value: "missing" },
] as const;

export type CustomContainerStatus = (typeof CustomContainerStatuses)[number]["value"];

/**
 * The label every custom container carries, with its row's id: the
 * installer's uninstall removes what carries it.
 */
export const CustomContainerLabel = "cobble.container_id";
