import { Box3, Mesh, Vector3, type Object3D } from "three";

export type ModelStats = {
    triangles: number;
    /**
     * Width, height and depth, in the file's own units.
     */
    size: [number, number, number];
};

/**
 * How many triangles a model is drawn with, and how big it is.
 */
export default function modelStats({ object }: { object: Object3D }): ModelStats {
    let triangles = 0;

    object.traverse((child) => {
        if (!(child instanceof Mesh)) return;

        const { index, attributes } = child.geometry;

        triangles += (index ? index.count : attributes.position?.count || 0) / 3;
    });

    const size = new Box3().setFromObject(object).getSize(new Vector3());

    return { triangles: Math.floor(triangles), size: [size.x, size.y, size.z] };
}
