import type { RefObject } from "react";
import Loading from "@moduletrace/twui/elements/Loading";
import Stack from "@moduletrace/twui/layout/Stack";
import useModelViewer from "@/src/hooks/use-model-viewer";
import FilePreviewNotice from "./file-preview-notice";
import ModelViewerToolbar from "./model-viewer-toolbar";

type Props = {
    url: string;
    name: string;
    size?: number;
};

/**
 * A 3D model in the file preview: drag to turn it, scroll or pinch to zoom,
 * right-drag (two fingers) to move it. It turns slowly by itself until it's
 * touched. Loaded lazily (`FilePreviewBody`), since three.js is large.
 */
export default function ModelViewer({ url, name, size }: Props) {
    const viewer = useModelViewer({ url, name, size });

    if (viewer.error) return <FilePreviewNotice message={viewer.error} />;

    return (
        <Stack className="grow min-h-0 w-full gap-0! items-stretch">
            <ModelViewerToolbar
                stats={viewer.stats}
                texture_problem={viewer.texture_problem}
                rotating={viewer.rotating}
                wireframe={viewer.wireframe}
                onRotate={viewer.toggleRotating}
                onWireframe={viewer.toggleWireframe}
                onReset={viewer.resetView}
            />
            <Stack className="relative grow min-h-0 w-full gap-0! items-stretch overflow-hidden bg-sunken">
                <Stack
                    componentRef={viewer.host_ref as RefObject<HTMLDivElement>}
                    onPointerDown={viewer.stopRotating}
                    className="absolute inset-0 gap-0! overflow-hidden cursor-grab active:cursor-grabbing"
                />
                {viewer.stats ? null : (
                    <Stack className="grow w-full items-center justify-center">
                        <Loading />
                    </Stack>
                )}
            </Stack>
        </Stack>
    );
}
