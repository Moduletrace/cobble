import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import { Grid3x3, Rotate3d, Shrink } from "lucide-react";
import type { ModelStats } from "@/src/functions/frontend/model-viewer/model-stats";
import formatModelSize from "@/src/utils/format-model-size";
import ImageViewerToolButton, { type ImageViewerTool } from "./image-viewer-tool-button";

type Props = {
    /**
     * Null while the model loads.
     */
    stats: ModelStats | null;
    /**
     * Why the model shows without its textures, empty when it has them.
     */
    texture_problem: string;
    rotating: boolean;
    wireframe: boolean;
    onRotate: () => void;
    onWireframe: () => void;
    onReset: () => void;
};

/**
 * The 3D preview's controls (turning, wireframe, back to the first view)
 * and what the model is: its triangles and its size in the file's units.
 */
export default function ModelViewerToolbar({
    stats,
    texture_problem,
    rotating,
    wireframe,
    onRotate,
    onWireframe,
    onReset,
}: Props) {
    const disabled = !stats;
    const tools: ImageViewerTool[] = [
        { id: "reset", icon: Shrink, title: "Back to the first view", label: "Fit", disabled, onClick: onReset },
        {
            id: "rotate",
            icon: Rotate3d,
            title: "Turn it slowly",
            label: "Rotate",
            pressed: rotating,
            disabled,
            onClick: onRotate,
        },
        {
            id: "wireframe",
            icon: Grid3x3,
            title: "Show its edges",
            label: "Wireframe",
            pressed: wireframe,
            disabled,
            onClick: onWireframe,
        },
    ];

    return (
        <Row className="w-full gap-1! flex-wrap items-center px-3 py-1.5 border-0 border-b border-solid border-hairline bg-paper">
            {tools.map((tool) => (
                <ImageViewerToolButton key={tool.id} {...tool} />
            ))}
            {stats ? (
                <Span className="ml-auto pl-2 text-[12px] leading-4 tabular-nums text-ink-secondary">
                    {texture_problem ? <Span className="font-bold text-ink">{`${texture_problem} · `}</Span> : null}
                    {stats.triangles ? `${stats.triangles.toLocaleString("en-US")} triangles · ` : ""}
                    {formatModelSize({ size: stats.size })}
                    <Span className="hidden md:inline">{" · Drag to turn, scroll to zoom"}</Span>
                </Span>
            ) : null}
        </Row>
    );
}
