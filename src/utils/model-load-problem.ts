type Params = {
    error: unknown;
    /**
     * The file points at other files (a `.bin`, pictures) it was sent without.
     */
    missing_files?: boolean;
};

/**
 * Why a 3D file can't be shown, in words for the person looking at it.
 */
export default function modelLoadProblem({ error, missing_files }: Params) {
    const reason = error instanceof Error ? error.message : String(error || "");

    if (/draco|ktx2/i.test(reason)) {
        return "This model is compressed in a way the preview doesn't read (Draco or KTX2). Download it to open it.";
    }

    if (missing_files) {
        return "This model keeps its data in other files beside it, so it can't be shown on its own. Save it as a single .glb file instead.";
    }

    return "This 3D file couldn't be read. It may be damaged, or not the format its name says. Download it to open it.";
}
