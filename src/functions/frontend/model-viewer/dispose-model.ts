import { Texture, type Material, type Mesh, type Object3D } from "three";

/**
 * Frees what a model holds on the graphics card: three.js never does it by
 * itself, so models opened one after another would pile up there.
 */
export default function disposeModel({ object }: { object: Object3D }) {
    object.traverse((child) => {
        const { geometry, material } = child as Partial<Mesh>;

        geometry?.dispose();

        for (const item of ([] as Material[]).concat(material || [])) {
            for (const value of Object.values(item)) {
                if (value instanceof Texture) value.dispose();
            }

            item.dispose();
        }
    });
}
