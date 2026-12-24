type Params = {
    job_id: number | string;
    /**
     * The `bot_files` id.
     */
    file_id: number | string;
};

/**
 * Adds a file to the ones a job saved (`params.made_file_ids`), once,
 * leaving the rest of its params as they are.
 */
export default function recordJobFileSql({ job_id, file_id }: Params) {
    const params = `CASE WHEN json_valid(params) THEN params ELSE '{}' END`;

    return {
        sql: `UPDATE bots_queue
              SET params = json_set(
                  ${params},
                  '$.made_file_ids',
                  json_insert(COALESCE(json_extract(${params}, '$.made_file_ids'), '[]'), '$[#]', ?)
              )
              WHERE id = ?
                  AND NOT EXISTS (
                      SELECT 1 FROM json_each(${params}, '$.made_file_ids') WHERE value = ?
                  )`,
        values: [Number(file_id), Number(job_id), Number(file_id)],
    };
}
