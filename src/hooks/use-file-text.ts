import { useEffect, useState } from "react";
import { AppData } from "@/src/data/app-data";
import readTextPreview from "@/src/utils/read-text-preview";

type FileText = {
    text: string | null;
    loading: boolean;
    error: string | null;
    truncated: boolean;
};

const Loading: FileText = { text: null, loading: true, error: null, truncated: false };

export default function useFileText({ url, size }: { url: string; size?: number }): FileText {
    const max = AppData.FilePreviewMaxTextBytes;
    const large = Boolean(size && size > max);
    const [state, setState] = useState<FileText>(Loading);

    useEffect(() => {
        const controller = new AbortController();
        setState(Loading);

        (async () => {
            try {
                const res = await fetch(url, {
                    credentials: "same-origin",
                    signal: controller.signal,
                    // Include one extra byte. Bound the stream even if the server ignores Range.
                    headers: large ? { Range: `bytes=0-${max}` } : undefined,
                });
                if (!res.ok || !res.body) throw new Error(`The file couldn't be read (${res.status}).`);

                const preview = await readTextPreview({ body: res.body, max });
                if (preview.text.includes("\u0000")) {
                    throw new Error("This file isn't text, so it can't be previewed here. Download it to open it.");
                }
                if (!controller.signal.aborted) setState({ ...preview, loading: false, error: null });
            } catch (error: unknown) {
                if (!controller.signal.aborted) {
                    setState({
                        ...Loading,
                        loading: false,
                        error: error instanceof Error ? error.message : "The file couldn't be read.",
                    });
                }
            }
        })();

        return () => controller.abort();
    }, [url, large, max]);

    return state;
}
