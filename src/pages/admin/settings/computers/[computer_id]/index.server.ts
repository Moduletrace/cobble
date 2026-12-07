import type {
    HostDirectoryMountView,
    PagePropsType,
    PageQueryObject,
} from "@/src/types";
import type { BunextPageServerFn } from "@moduletrace/bunext/types";
import grabBots from "@/src/functions/backend/db/bots/grab-bots";
import grabComputerAccess from "@/src/functions/backend/db/computers/grab-computer-access";
import grabUserComputer from "@/src/functions/backend/db/computers/grab-user-computer";
import grabUserComputers from "@/src/functions/backend/db/computers/grab-user-computers";
import BunSQLite from "@moduletrace/bun-sqlite";
import grabServices from "@/src/functions/backend/db/services/grab-services";
import grabHostDirectories from "@/src/functions/backend/db/host-directories/grab-host-directories";
import grabUserWorkspaces from "@/src/functions/backend/db/workspaces/grab-user-workspaces";
import grabCrewSettingsServerProps from "../../(functions)/grab-crew-settings-server-props";
import railBots from "@/src/utils/rail-bots";
import railWorkspaces from "@/src/utils/rail-workspaces";

/**
 * One computer's settings: its state and resources, direct bot access,
 * linked workspaces, and retrying or deleting it. For super admins and
 * admins; only super admins edit, retry and delete.
 */
export const server: BunextPageServerFn<PagePropsType> = async (params) => {
    const settings = await grabCrewSettingsServerProps(params);

    if (!settings.props?.person?.id) return settings;

    const query: PageQueryObject = params.query;
    const user_id = settings.props.person.id;

    const allowed = await grabUserComputer({
        computer_id: String(query.computer_id),
        user_id,
    });

    if (!allowed?.id) {
        return {
            redirect: {
                destination: "/admin/settings/computers",
                permanent: false,
            },
        };
    }

    const [
        computer,
        bots,
        workspaces,
        access,
        host_directories,
        services,
        service_bots,
    ] = await Promise.all([
        grabUserComputers({ computer_id: allowed.id }).then(
            (rows) => rows[0] || allowed,
        ),
        grabBots({ user_id }),
        grabUserWorkspaces({ user_id }),
        grabComputerAccess({ computer_id: allowed.id, user_id }),
        grabHostDirectories(),
        grabServices({ computer_ids: [Number(allowed.id)] }),
        BunSQLite.sql<{ id: number; name: string; kind: string | null }>({
            sql: `SELECT id, name, kind FROM bots ORDER BY kind = 'coordinator' DESC, name COLLATE NOCASE`,
        }).then((res) => res.payload || []),
    ]);

    const computer_host_directories: HostDirectoryMountView[] =
        host_directories.flatMap((directory) => {
            const link = directory.computers.find(
                (item) => Number(item.computer_id) == Number(allowed.id),
            );

            if (!link) return [];

            return [
                {
                    host_directory_id: Number(directory.id),
                    name: String(directory.name || ""),
                    source: String(directory.source || ""),
                    access: link.access as HostDirectoryMountView["access"],
                    checks: link.check ? [link.check] : [],
                },
            ];
        });

    return {
        props: {
            ...settings.props,
            computer,
            bots: railBots({ bots }),
            workspaces: railWorkspaces({ workspaces }),
            computer_bots: access.bots,
            computer_workspaces: access.workspaces,
            computer_host_directories,
            services,
            service_bots,
        },
    };
};
