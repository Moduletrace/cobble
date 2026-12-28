import { useEffect, useRef, useState } from "react";
import createModelStage, { type ModelStage } from "@/src/functions/frontend/model-viewer/create-model-stage";
import loadModel from "@/src/functions/frontend/model-viewer/load-model";
import modelStats, { type ModelStats } from "@/src/functions/frontend/model-viewer/model-stats";
import formatBytes from "@/src/utils/format-bytes";
import modelFormat, { ModelPreviewMaxBytes } from "@/src/utils/model-format";
import modelTextureProblem from "@/src/utils/model-texture-problem";

type Params = {
    url: string;
    name: string;
    size?: number;
};

/**
 * Loads a 3D file and keeps it drawn in the element `host_ref` is on, with
 * the switches its toolbar shows. It turns by itself until it's dragged or
 * the turning is switched off, and starts still under reduced motion.
 */
export default function useModelViewer({ url, name, size }: Params) {
    const host_ref = useRef<HTMLDivElement>(null);
    const stage = useRef<ModelStage | null>(null);
    const [stats, setStats] = useState<ModelStats | null>(null);
    const [texture_problem, setTextureProblem] = useState("");
    const [error, setError] = useState("");
    const [rotating, setRotating] = useState(
        () => typeof window != "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    const [wireframe, setWireframe] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;

        setStats(null);
        setError("");

        (async () => {
            const max = ModelPreviewMaxBytes;
            const too_large = `This model is over ${formatBytes({ bytes: max })}, too large to show here. Download it to open it.`;
            const format = modelFormat({ name });

            if (!format) throw new Error("This kind of 3D file can't be previewed here. Download it to open it.");
            if (size && size > max) throw new Error(too_large);

            const res = await fetch(url, { credentials: "same-origin", signal });

            if (!res.ok) throw new Error(`The file couldn't be read (${res.status}).`);
            if (Number(res.headers.get("content-length")) > max) throw new Error(too_large);

            const model = await loadModel({ bytes: await res.arrayBuffer(), format });

            if (signal.aborted || !host_ref.current) return;

            const model_stats = modelStats({ object: model.object });

            if (!model_stats.size.some((side) => side > 0)) throw new Error("This 3D file has no shapes in it.");

            try {
                stage.current = createModelStage({ host: host_ref.current, model, label: `3D model ${name}` });
            } catch {
                throw new Error("This browser can't draw 3D (WebGL is off or missing). Download the file to open it.");
            }

            setTextureProblem(modelTextureProblem(model));
            setStats(model_stats);
        })().catch((reason: unknown) => {
            if (!signal.aborted) setError(reason instanceof Error ? reason.message : "The file couldn't be read.");
        });

        return () => {
            controller.abort();
            stage.current?.dispose();
            stage.current = null;
        };
    }, [url, name, size]);

    useEffect(() => {
        stage.current?.setRotating({ on: rotating });
    }, [rotating, stats]);

    useEffect(() => {
        stage.current?.setWireframe({ on: wireframe });
    }, [wireframe, stats]);

    return {
        host_ref,
        stats,
        texture_problem,
        error,
        rotating,
        wireframe,
        toggleRotating: () => setRotating((on) => !on),
        toggleWireframe: () => setWireframe((on) => !on),
        stopRotating: () => setRotating(false),
        resetView: () => stage.current?.resetView(),
    };
}
