import { useEffect, useRef, useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import { twMerge } from "tailwind-merge";
import { Check, Code } from "lucide-react";
import { AppData } from "@/src/data/app-data";
import copyPendingText from "@/src/utils/copy-pending-text";

type Props = {
    graphic_id: number;
    className?: string;
};

/**
 * Copy HTML: puts a graphic's HTML, as its bot wrote it, on the clipboard.
 * Read fresh on each click (a bot may have changed it since), the write
 * starting on the click itself so Safari allows it. Shows a check for a
 * moment, then goes back.
 */
export default function CopyGraphicHtmlButton({ graphic_id, className }: Props) {
    const [copied, set_copied] = useState(false);
    const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (timeout.current) clearTimeout(timeout.current);
        };
    }, []);

    const copy = async () => {
        const text = fetchApi<{}, APIResponseObject<{ html: string }>>(
            `/api/admin/graphics/get-graphic-html?graphic_id=${graphic_id}`,
            { method: "GET" },
        ).then((res) => {
            if (!res?.success || typeof res.singleRes?.html != "string") {
                throw new Error(res?.msg || "This graphic isn't available.");
            }

            return res.singleRes.html;
        });

        try {
            const worked = await copyPendingText({ text });

            if (!worked) {
                window.alert("Couldn't copy the graphic's HTML to the clipboard.");
                return;
            }

            set_copied(true);
            timeout.current = setTimeout(() => set_copied(false), AppData.CopyConfirmationMs);
        } catch {
            window.alert("Couldn't copy the graphic's HTML.");
        }
    };

    return (
        <Button
            type="button"
            variant="ghost"
            color="text"
            title={copied ? "Copied" : "Copy HTML"}
            aria-label={copied ? "Copied" : "Copy HTML"}
            disabled={copied}
            onClick={() => {
                if (!copied) void copy();
            }}
            className={twMerge("shrink-0", className)}
        >
            {copied ? <Check size={14} aria-hidden /> : <Code size={14} aria-hidden />}
        </Button>
    );
}
