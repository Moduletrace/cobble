import BunSQLite from "@moduletrace/bun-sqlite";
import type { BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS } from "@/db/types/db";
import type { CustomContainerView } from "@/src/types";
import AppError from "@/src/utils/app-error";
import parseCustomContainerRow from "./parse-custom-container-row";

/**
 * Every custom container, by name.
 */
export default async function grabCustomContainers(): Promise<CustomContainerView[]> {
    const rows =
        (
            await BunSQLite.sql<BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS>({
                sql: `SELECT * FROM custom_containers ORDER BY name COLLATE NOCASE`,
            })
        ).payload || [];

    const parsed = await Promise.all(rows.map((row) => parseCustomContainerRow({ row })));

    return parsed.map(({ view }) => view);
}

/**
 * One custom container read whole, or an `AppError`.
 */
export async function grabCustomContainer({ container_id }: { container_id: number | string }) {
    const row = (
        await BunSQLite.sql<BUN_SQLITE_COBBLE_CUSTOM_CONTAINERS>({
            sql: `SELECT * FROM custom_containers WHERE id = ?`,
            values: [Number(container_id)],
        })
    ).payload?.[0];

    if (!row) throw new AppError(`Container #${container_id} doesn't exist.`);

    return await parseCustomContainerRow({ row });
}
