/**
 * Builds the CLI providers companion from `cli-providers/Dockerfile` as
 * `cobble-cli-providers:local`, the image `bun run dev` runs. Run it again
 * after changing the companion. Extra arguments go to `docker build`
 * (e.g. `--pull`, `--no-cache`).
 */
const build = Bun.spawn(
    ["docker", "build", "-t", "cobble-cli-providers:local", "-f", "cli-providers/Dockerfile", ...process.argv.slice(2), "."],
    { stdio: ["inherit", "inherit", "inherit"] },
);

process.exit(await build.exited);
