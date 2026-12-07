import BunSQLite from "@moduletrace/bun-sqlite";
import type { PagePropsType } from "@/src/types";
import type { BunextPageServerFn } from "@moduletrace/bunext/types";
import grabUserComputers from "@/src/functions/backend/db/computers/grab-user-computers";
import grabServices from "@/src/functions/backend/db/services/grab-services";
import grabUserWorkspaces from "@/src/functions/backend/db/workspaces/grab-user-workspaces";
import grabCrewSettingsServerProps from "../(functions)/grab-crew-settings-server-props";

/**
 * Crew managers: every service on every computer, with the computers,
 * bots and workspaces a new one may use.
 */
export const server: BunextPageServerFn<PagePropsType> = async (params) => {
    const settings = await grabCrewSettingsServerProps(params);

    if (!settings.props?.person?.id) return settings;

    const user_id = Number(settings.props.person.id);
    const [services, computers, workspaces, bots] = await Promise.all([
        grabServices(),
        grabUserComputers({ user_id }),
        grabUserWorkspaces({ user_id }),
        BunSQLite.sql<{ id: number; name: string; kind: string | null }>({
            sql: `SELECT id, name, kind FROM bots ORDER BY kind = 'coordinator' DESC, name COLLATE NOCASE`,
        }),
    ]);

    return {
        props: {
            ...settings.props,
            services,
            computers: computers.filter((computer) => computer.connection != "ssh"),
            workspaces,
            service_bots: bots.payload || [],
        },
    };
};
