import { describe, expect, test } from "bun:test";
import { AppData } from "@/src/data/app-data";
import computerRunDirs from "@/src/utils/computer-work-dirs";
import { serviceBaseDir, serviceDirs, serviceFile } from "./service-paths";

const worker = computerRunDirs({ bot_id: 7, user_id: 2 });
const in_workspace = computerRunDirs({ bot_id: 7, user_id: 2, workspace_id: 4 });

describe("serviceBaseDir", () => {
    test("a bot's services live in its folder, one folder per place", () => {
        expect(serviceBaseDir({ bot_dirs: worker })).toBe(`${worker.bot_dir}/.cobble/services/own`);
        expect(serviceBaseDir({ bot_dirs: in_workspace, workspace_id: 4 })).toBe(
            `${in_workspace.bot_dir}/.cobble/services/workspace-4`,
        );
    });

    test("the main user's live in the workspace root", () => {
        expect(serviceFile({ bot_dirs: null, file: "keeper.py" })).toBe(
            `${AppData.ComputerWorkspaceDir}/.cobble/services/main/keeper.py`,
        );
    });
});

describe("serviceDirs", () => {
    test("a bot's folder is relative to its own, the user's folder first", () => {
        expect(serviceDirs({ bot_dirs: worker, dir: "api" })).toEqual([`${worker.cwd}/api`, `${worker.bot_dir}/api`]);
        expect(serviceDirs({ bot_dirs: worker, dir: "" })).toEqual([worker.bot_dir]);
    });

    test("a bot's folder can't climb out or be absolute", () => {
        expect(() => serviceDirs({ bot_dirs: worker, dir: "../x" })).toThrow();
        expect(() => serviceDirs({ bot_dirs: worker, dir: "/etc" })).toThrow();
    });

    test("the main user starts anywhere", () => {
        expect(serviceDirs({ bot_dirs: null, dir: "/opt/app" })).toEqual(["/opt/app"]);
        expect(serviceDirs({ bot_dirs: null, dir: "apps/web" })).toEqual([`${AppData.ComputerWorkspaceDir}/apps/web`]);
        expect(serviceDirs({ bot_dirs: null, dir: "~/srv" })).toEqual(["/home/gem/srv"]);
        expect(serviceDirs({ bot_dirs: null, dir: "" })).toEqual([AppData.ComputerWorkspaceDir]);
    });
});
