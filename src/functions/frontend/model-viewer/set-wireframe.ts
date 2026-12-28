import { Mesh, type Material, type Object3D } from "three";

/**
 * Shows a model's edges instead of its surfaces, or puts them back.
 */
export default function setWireframe({ object, on }: { object: Object3D; on: boolean }) {
    object.traverse((child) => {
        if (!(child instanceof Mesh)) return;

        for (const material of ([] as Material[]).concat(child.material)) {
            if ("wireframe" in material) material.wireframe = on;
        }
    });
}
