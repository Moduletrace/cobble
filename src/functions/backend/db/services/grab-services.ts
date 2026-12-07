import BunSQLite from "@moduletrace/bun-sqlite";
import type { ServiceView } from "@/src/types";
import serviceView, { type ServiceRow } from "@/src/utils/service-view";
import { ServiceSelectSql } from "./service-query";

type Params = {
    /** Only these computers' services. */
    computer_ids?: number[];
    /** Only this one. */
    service_id?: number | string;
};

/**
 * Services with the names of where they run, by computer then name.
 * Callers check who may see them.
 */
export default async function grabServices({ computer_ids, service_id }: Params = {}): Promise<ServiceView[]> {
    if (computer_ids && !computer_ids.length) return [];

    const where: string[] = [];
    const values: (number | string)[] = [];

    if (computer_ids) {
        where.push(`s.computer_id IN (${computer_ids.map(() => "?").join(", ")})`);
        values.push(...computer_ids.map(Number));
    }

    if (service_id) {
        where.push(`s.id = ?`);
        values.push(Number(service_id));
    }

    const rows =
        (
            await BunSQLite.sql<ServiceRow>({
                sql: `${ServiceSelectSql} ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
                    ORDER BY c.name COLLATE NOCASE, s.name COLLATE NOCASE`,
                values,
            })
        ).payload || [];

    return rows.map((row) => serviceView({ row }));
}
