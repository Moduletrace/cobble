import { expect, test } from "bun:test";
import filePreviewKind from "./file-preview-kind";
import formatModelSize from "./format-model-size";
import modelFormat, { ModelFormats } from "./model-format";
import modelLoadProblem from "./model-load-problem";
import modelTextureProblem from "./model-texture-problem";

test("modelFormat reads the format from the name", () => {
    expect(modelFormat({ name: "models/Barrel.GLB" })).toBe("glb");
    expect(modelFormat({ name: "bracket.3mf" })).toBe("3mf");
    expect(modelFormat({ name: "scene.blend" })).toBeNull();
    expect(modelFormat({ name: "stl" })).toBeNull();
    expect(modelFormat({})).toBeNull();
});

test("formatModelSize keeps three figures a side", () => {
    expect(formatModelSize({ size: [1.60234, 1903.2, 0] })).toBe("1.6 x 1,900 x 0");
});

test("modelLoadProblem names a compression it doesn't read", () => {
    expect(modelLoadProblem({ error: new Error("THREE.GLTFLoader: No DRACOLoader instance provided.") })).toContain("Draco");
});

test("the file preview opens every format the viewer reads as a model", () => {
    for (const format of ModelFormats) expect(filePreviewKind({ name: `a.${format}` })).toBe("model");
});

test("a model shown without its textures says why", () => {
    expect(modelTextureProblem({ missing_files: false, broken_textures: true })).toContain("damaged");
    expect(modelTextureProblem({ missing_files: true, broken_textures: true })).toContain("other files");
    expect(modelTextureProblem({ missing_files: false, broken_textures: false })).toBe("");
});
