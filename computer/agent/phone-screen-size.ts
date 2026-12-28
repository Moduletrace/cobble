type Params = {
    /**
     * The room the viewer has for the screen, in any unit: only its shape
     * counts.
     */
    width: number;
    height: number;
    /**
     * Chrome's device scale factor.
     */
    scale: number;
};

/**
 * The narrowest window Chrome opens on a desktop, in its own (scaled)
 * units. Pages lay out as on a phone below 640 or 768.
 */
export const PhoneWindowWidth = 500;

/**
 * How tall the screen may be for its width: a view squeezed by a keyboard
 * or a very long one still gets a usable screen.
 */
const MinRatio = 1;
const MaxRatio = 2.4;

/**
 * The screen a phone's view gets, in pixels: as narrow as Chrome goes, in
 * the shape of the view, so it fills it. Null for a size that isn't one.
 */
export default function phoneScreenSize({ width, height, scale }: Params) {
    if (!(width > 0) || !(height > 0) || !Number.isFinite(width) || !Number.isFinite(height)) return null;

    const ratio = Math.min(MaxRatio, Math.max(MinRatio, height / width));
    const screen_width = Math.ceil(PhoneWindowWidth * scale);

    return { width: screen_width, height: Math.round(screen_width * ratio) };
}
