type Params = {
    /**
     * A job's parsed `params`.
     */
    params?: Record<string, unknown> | null;
};

/**
 * The files a job saved, in every attempt so far (`recordJobFile`).
 */
export default function readMadeFileIds({ params }: Params): number[] {
    const ids = params?.made_file_ids;

    return Array.isArray(ids) ? ids.map(Number).filter((id) => Number.isInteger(id) && id > 0) : [];
}
