import extensionOf from "./extension-of";

/**
 * The 3D formats the file preview opens. A `.gltf` must hold its own data:
 * one that points at a `.bin` or pictures beside it can't be drawn alone.
 */
export const ModelFormats = ["glb", "gltf", "stl", "obj", "ply", "3mf", "fbx"] as const;

/**
 * Largest 3D file the preview draws: it is read whole into the browser's
 * memory, and a phone's graphics memory is small. Here rather than in
 * `AppData`, which ships with every page.
 */
export const ModelPreviewMaxBytes = 100 * 1024 * 1024;

export type ModelFormat = (typeof ModelFormats)[number];

/**
 * The 3D format a file is in, from its name, or null when it isn't one.
 */
export default function modelFormat({ name }: { name?: string | null }): ModelFormat | null {
    const extension = extensionOf({ name });

    return ModelFormats.find((format) => format == extension) || null;
}
