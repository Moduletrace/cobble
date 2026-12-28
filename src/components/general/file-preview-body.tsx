import { lazy, Suspense } from "react";
import Loading from "@moduletrace/twui/elements/Loading";
import Stack from "@moduletrace/twui/layout/Stack";
import type { FilePreviewKind } from "@/src/utils/file-preview-kind";
import FilePreviewNotice from "./file-preview-notice";
import ImageViewer from "./image-viewer";
import FilePreviewText from "./file-preview-text";

/**
 * Loaded when a 3D file opens: three.js is too large to come with the rest.
 */
const ModelViewer = lazy(() => import("./model-viewer"));

type Props = {
    kind: FilePreviewKind;
    name: string;
    url: string;
    size?: number;
};

/**
 * The preview itself, by kind. Media the browser draws itself (images,
 * PDFs, audio, video) load from the file's URL, an image in a viewer with
 * zoom and fits (`ImageViewer`), a 3D model in one that turns it
 * (`ModelViewer`, which fetches nothing the file names); text kinds are read into
 * the page (`FilePreviewText`). Nothing here runs the file: an SVG shows
 * through `<img>`, which runs no script, and an HTML page in a frame
 * sandboxed twice (the attribute here and the `sandbox` CSP the media
 * server sends with it, `servedFileHeaders`): its scripts run, but with an
 * origin of its own (never `allow-same-origin`), no forms and no network.
 */
export default function FilePreviewBody({ kind, name, url, size }: Props) {
    if (kind == "image") {
        return <ImageViewer url={url} name={name} />;
    }

    if (kind == "pdf") {
        return (
            <iframe
                src={url}
                title={name}
                className="block grow w-full border-0 bg-paper"
            />
        );
    }

    if (kind == "html") {
        return (
            <iframe
                src={url}
                title={name}
                sandbox="allow-scripts"
                referrerPolicy="no-referrer"
                className="block grow w-full border-0 bg-paper"
            />
        );
    }

    if (kind == "audio") {
        return (
            <Stack className="grow w-full items-center justify-center p-6">
                <audio
                    src={url}
                    controls
                    preload="metadata"
                    className="w-full max-w-xl"
                    autoPlay
                    loop
                />
            </Stack>
        );
    }

    if (kind == "video") {
        return (
            <Stack className="grow min-h-0 w-full items-center justify-center p-4 bg-sunken">
                <video
                    src={url}
                    controls
                    preload="metadata"
                    className="max-w-full max-h-full"
                    autoPlay
                    loop
                />
            </Stack>
        );
    }

    if (kind == "model") {
        return (
            <Suspense
                fallback={
                    <Stack className="grow w-full items-center justify-center">
                        <Loading />
                    </Stack>
                }
            >
                <ModelViewer url={url} name={name} size={size} />
            </Suspense>
        );
    }

    if (kind == "none") {
        return (
            <FilePreviewNotice message="This kind of file can't be previewed here. Download it to open it." />
        );
    }

    return <FilePreviewText kind={kind} url={url} size={size} />;
}
