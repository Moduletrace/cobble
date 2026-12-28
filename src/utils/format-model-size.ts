/**
 * A model's width, height and depth, short enough for a toolbar. The unit
 * isn't named: most 3D files don't say which one they are in.
 */
export default function formatModelSize({ size }: { size: [number, number, number] }) {
    return size.map((side) => Number(side.toPrecision(3)).toLocaleString("en-US")).join(" x ");
}
