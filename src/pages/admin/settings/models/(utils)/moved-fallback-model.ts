type Params = {
    /**
     * The backup model ids in their current order.
     */
    ids: number[];
    /**
     * The place of the backup being moved.
     */
    index: number;
    /**
     * -1 to move it earlier in the list, 1 to move it later.
     */
    direction: -1 | 1;
};

/**
 * The backup ids with the one at `index` swapped with its neighbour in
 * `direction`: unchanged (a copy) at either end of the list.
 */
export default function movedFallbackModel({ ids, index, direction }: Params): number[] {
    const moved = [...ids];
    const target = index + direction;

    if (index < 0 || index >= moved.length || target < 0 || target >= moved.length) return moved;

    const other = moved[target]!;

    moved[target] = moved[index]!;
    moved[index] = other;

    return moved;
}
