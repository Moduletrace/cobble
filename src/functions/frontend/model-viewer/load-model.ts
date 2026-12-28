import {
    DoubleSide,
    LoadingManager,
    Mesh,
    MeshStandardMaterial,
    Points,
    PointsMaterial,
    type AnimationClip,
    type BufferGeometry,
    type Object3D,
} from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { ThreeMFLoader } from "three/addons/loaders/3MFLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { PLYLoader } from "three/addons/loaders/PLYLoader.js";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import type { ModelFormat } from "@/src/utils/model-format";
import modelLoadProblem from "@/src/utils/model-load-problem";

type Params = {
    bytes: ArrayBuffer;
    format: ModelFormat;
};

export type LoadedModel = {
    object: Object3D;
    animations: AnimationClip[];
    /**
     * The file names pictures that aren't in it, so it shows without them.
     */
    missing_files: boolean;
    /**
     * A picture in the file couldn't be read, so the model shows without
     * it: said on screen, or a broken file looks like a plain white model.
     */
    broken_textures: boolean;
};

/**
 * A 3D file read into a three.js object. The file comes from a user, a bot
 * or a site, so nothing it names is ever fetched: only data it carries
 * itself (`data:` and `blob:`) loads, and every other address is answered
 * with nothing, which keeps a model from calling out from the viewer's
 * browser. Throws with a line fit to show when it can't be read.
 */
export default async function loadModel({ bytes, format }: Params): Promise<LoadedModel> {
    const manager = new LoadingManager();
    let missing_files = false;
    let broken_textures = false;
    let loading = false;
    let settle = () => {};
    const settled = new Promise<void>((resolve) => (settle = resolve));

    manager.onStart = () => (loading = true);
    manager.onError = () => (broken_textures = true);
    manager.onLoad = () => {
        loading = false;
        settle();
    };

    manager.setURLModifier((url) => {
        if (/^(data|blob):/i.test(url)) return url;

        missing_files = true;

        return "data:,";
    });

    try {
        const { object, animations = [] } = await parse({ bytes, format, manager });

        // Some loaders hand the model back while its pictures still load.
        if (loading) await settled;

        return { object, animations, missing_files, broken_textures };
    } catch (error) {
        throw new Error(modelLoadProblem({ error, missing_files }));
    }
}

async function parse({
    bytes,
    format,
    manager,
}: Params & { manager: LoadingManager }): Promise<{ object: Object3D; animations?: AnimationClip[] }> {
    if (format == "glb" || format == "gltf") {
        const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder);
        const gltf = await loader.parseAsync(bytes, "");

        return { object: gltf.scene, animations: gltf.animations };
    }

    if (format == "fbx") {
        const object = new FBXLoader(manager).parse(bytes, "");

        return { object, animations: object.animations };
    }

    if (format == "obj") {
        return { object: new OBJLoader(manager).parse(new TextDecoder().decode(bytes)) };
    }

    if (format == "3mf") {
        return { object: zUp({ object: new ThreeMFLoader(manager).parse(bytes) }) };
    }

    if (format == "stl") {
        return { object: zUp({ object: geometryObject({ geometry: new STLLoader(manager).parse(bytes) }) }) };
    }

    const geometry = new PLYLoader(manager).parse(bytes);

    return { object: geometryObject({ geometry, points: !geometry.index }) };
}

/**
 * A bare shape with a plain material, or its own colours when it has them;
 * a scan with no faces shows as points.
 */
function geometryObject({ geometry, points }: { geometry: BufferGeometry; points?: boolean }) {
    const vertexColors = geometry.hasAttribute("color");
    const color = vertexColors ? 0xffffff : 0xb8b8b8;

    if (points) {
        return new Points(geometry, new PointsMaterial({ color, vertexColors, size: 2, sizeAttenuation: false }));
    }

    if (!geometry.hasAttribute("normal")) geometry.computeVertexNormals();

    return new Mesh(
        geometry,
        new MeshStandardMaterial({ color, vertexColors, roughness: 0.7, metalness: 0.05, side: DoubleSide }),
    );
}

/**
 * Print formats are drawn with Z up; the viewer, like glTF, has Y up.
 */
function zUp({ object }: { object: Object3D }) {
    object.rotation.x = -Math.PI / 2;

    return object;
}
