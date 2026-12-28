import { expect, test } from "bun:test";
import loadModel from "./load-model";
import modelStats from "./model-stats";

const triangle = new Float32Array([0, 0, 0, 2, 0, 0, 0, 3, 0]);

function gltf({ uri }: { uri: string }) {
    return new TextEncoder().encode(
        JSON.stringify({
            asset: { version: "2.0" },
            scene: 0,
            scenes: [{ nodes: [0] }],
            nodes: [{ mesh: 0 }],
            meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
            accessors: [
                { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [0, 0, 0], max: [2, 3, 0] },
            ],
            bufferViews: [{ buffer: 0, byteLength: 36 }],
            buffers: [{ byteLength: 36, uri }],
        }),
    ).buffer as ArrayBuffer;
}

/**
 * The same model as one binary file, its data in the second chunk.
 */
function glb() {
    const { buffers, ...rest } = JSON.parse(new TextDecoder().decode(gltf({ uri: "" })));
    const text = JSON.stringify({ ...rest, buffers: [{ byteLength: buffers[0].byteLength }] });
    const json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4, " "));
    const header = Buffer.alloc(20);
    const chunk = Buffer.alloc(8);

    header.write("glTF", 0);
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(28 + json.length + 36, 8);
    header.writeUInt32LE(json.length, 12);
    header.write("JSON", 16);
    chunk.writeUInt32LE(36, 0);
    chunk.write("BIN\0", 4);

    return new Uint8Array(Buffer.concat([header, json, chunk, Buffer.from(triangle.buffer)])).buffer as ArrayBuffer;
}

test("a GLB loads, with its triangles and size", async () => {
    const model = await loadModel({ bytes: glb(), format: "glb" });

    expect(modelStats({ object: model.object })).toEqual({ triangles: 1, size: [2, 3, 0] });
    expect(model.missing_files).toBe(false);
});

test("an address a model names is never fetched", async () => {
    let hits = 0;
    const server = Bun.serve({
        port: 0,
        fetch: () => {
            hits++;
            return new Response(triangle);
        },
    });

    try {
        const bytes = gltf({ uri: `http://localhost:${server.port}/mesh.bin` });

        await expect(loadModel({ bytes, format: "gltf" })).rejects.toThrow("other files beside it");
        expect(hits).toBe(0);
    } finally {
        server.stop(true);
    }
});

test("an OBJ and an STL load, the STL turned from Z up to Y up", async () => {
    const obj = new TextEncoder().encode("v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n").buffer as ArrayBuffer;
    const stl = new TextEncoder().encode(
        "solid a\nfacet normal 0 1 0\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 0 5\nendloop\nendfacet\nendsolid a\n",
    ).buffer as ArrayBuffer;

    const from_obj = await loadModel({ bytes: obj, format: "obj" });
    const from_stl = await loadModel({ bytes: stl, format: "stl" });

    expect(modelStats({ object: from_obj.object }).triangles).toBe(1);
    expect(modelStats({ object: from_stl.object }).size[1]).toBeCloseTo(5);
});

test("a file that isn't what its name says is refused in plain words", async () => {
    const bytes = new TextEncoder().encode("MESHY.AI not a model at all").buffer as ArrayBuffer;

    await expect(loadModel({ bytes, format: "glb" })).rejects.toThrow("couldn't be read");
});
