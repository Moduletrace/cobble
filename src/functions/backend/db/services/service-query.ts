/**
 * A service row with the names of where it runs, for `serviceView`.
 */
export const ServiceSelectSql = `SELECT s.*, c.name AS computer_name, co.name AS computer_hostname,
        b.name AS bot_name, b.kind AS bot_kind, w.name AS workspace_name
    FROM services s
    JOIN computers c ON c.id = s.computer_id
    LEFT JOIN containers co ON co.id = c.container_id
    LEFT JOIN bots b ON b.id = s.bot_id
    LEFT JOIN workspaces w ON w.id = s.workspace_id`;
