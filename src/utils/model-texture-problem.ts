type Params = {
    missing_files: boolean;
    broken_textures: boolean;
};

/**
 * Why a model shows without its colours, or nothing when it has them all.
 */
export default function modelTextureProblem({ missing_files, broken_textures }: Params) {
    if (missing_files) return "Shown without its textures: they are in other files";
    if (broken_textures) return "Shown without its textures: they are damaged in this file";

    return "";
}
