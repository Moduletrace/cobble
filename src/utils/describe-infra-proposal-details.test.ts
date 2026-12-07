import { describe, expect, test } from "bun:test";
import describeInfraProposalDetails from "./describe-infra-proposal-details";

describe("describeInfraProposalDetails", () => {
    test("a new service names its computer and account, then what it saves", () => {
        const rows = describeInfraProposalDetails({
            kind: "service",
            action: "create",
            data: { name: "API", command: "bun run server.ts", port: 8000, computer_id: 2 },
            computer_name: "Main",
            runs_as: "Builder's own account (cb-4)",
            missing_env: [],
        });

        expect(rows.map((row) => row.label)).toEqual(["Computer", "Runs as", "Name", "Command", "Port"]);
        expect(rows.find((row) => row.label == "Command")?.value).toBe("bun run server.ts");
    });

    test("a change shows only what changes, without the computer", () => {
        const rows = describeInfraProposalDetails({
            kind: "service",
            action: "change",
            data: { restart_policy: "on-failure" },
            computer_name: "Main",
            runs_as: "x",
            missing_env: [],
        });

        expect(rows).toEqual([{ label: "Restart", value: "on-failure", block: false }]);
    });

    test("a container lists volumes as a block and says which env keys are missing", () => {
        const rows = describeInfraProposalDetails({
            kind: "container",
            action: "create",
            data: { name: "Postgres", slug: "postgres", image: "postgres:17", volumes: [{ name: "pgdata", target: "/var/lib/postgresql/data" }, { name: "backups", target: "/backups" }], env: [{ name: "POSTGRES_PASSWORD", key: "DB_PASSWORD" }] },
            computer_name: null,
            runs_as: null,
            missing_env: ["POSTGRES_PASSWORD"],
        });

        expect(rows.find((row) => row.label == "Volumes")?.block).toBe(true);
        expect(rows.find((row) => row.label == "Volumes")?.value).toBe("pgdata -> /var/lib/postgresql/data\nbackups -> /backups");
        expect(rows.find((row) => row.label.startsWith("Env"))?.value).toBe("POSTGRES_PASSWORD <- DB_PASSWORD");
        expect(rows.at(-1)?.label).toBe("Missing env");
        expect(rows.at(-1)?.value).toContain("POSTGRES_PASSWORD");
    });

    test("deleting one says what goes and what stays", () => {
        const container = describeInfraProposalDetails({
            kind: "container",
            action: "delete",
            data: { slug: "postgres", image: "postgres:17", volumes: [{ name: "pgdata", target: "/var/lib/postgresql/data" }] },
            computer_name: null,
            runs_as: null,
            missing_env: [],
        });

        expect(container.find((row) => row.label == "What stays")?.value).toContain("volumes' folders");

        const service = describeInfraProposalDetails({
            kind: "service",
            action: "delete",
            data: { computer_id: 1, command: "node server.js" },
            computer_name: "Main computer",
            runs_as: "gem",
            missing_env: [],
        });

        expect(service.map((row) => row.label)).toEqual(["Computer", "Command", "What stays"]);
    });
});

