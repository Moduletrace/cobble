import { useLayoutEffect, type RefObject } from "react";
import { autoUpdate, computePosition, flip, offset, shift, size } from "@floating-ui/dom";

type Params = {
    open: boolean;
    /** The field the list hangs from. */
    anchor: RefObject<HTMLElement | null>;
    /** The list, rendered `fixed` in a portal on `document.body`. */
    list: RefObject<HTMLElement | null>;
    /** The tallest the list grows, in pixels. */
    max_height?: number;
};

/**
 * Keeps a portaled list under its field (or above it, when there is more
 * room there), as wide as the field and no taller than the viewport allows.
 * A list positioned inside a modal is cut off by the modal's scroll box, so
 * it lives on the body and is placed from the field's rectangle instead,
 * following every scroll and resize. The position is written straight onto
 * the element (as `quote-selection-button` does), never through a render.
 */
export default function useAnchoredList({ open, anchor, list, max_height = 240 }: Params) {
    useLayoutEffect(() => {
        const reference = anchor.current;
        const floating = list.current;

        if (!open || !reference || !floating) return;

        const place = () =>
            computePosition(reference, floating, {
                strategy: "fixed",
                placement: "bottom-start",
                middleware: [
                    offset(4),
                    flip({ padding: 8 }),
                    size({
                        padding: 8,
                        apply({ rects, availableHeight }) {
                            floating.style.width = `${rects.reference.width}px`;
                            floating.style.maxHeight = `${Math.max(0, Math.min(max_height, availableHeight))}px`;
                        },
                    }),
                    shift({ padding: 8 }),
                ],
            }).then(({ x, y }) => {
                floating.style.left = `${x}px`;
                floating.style.top = `${y}px`;
                floating.style.visibility = "visible";
            });

        return autoUpdate(reference, floating, place);
    }, [open, anchor, list, max_height]);
}
