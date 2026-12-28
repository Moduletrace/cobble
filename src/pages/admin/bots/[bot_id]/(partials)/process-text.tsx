import { useEffect, useRef, type RefObject } from "react";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { twMerge } from "tailwind-merge";

type Props = {
    text: string;
    /**
     * Stay on the last line as more comes, unless the user scrolled up.
     */
    follow?: boolean;
};

/**
 * A command or its output, in a box that scrolls.
 */
export default function ProcessText({ text, follow }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const at_end = useRef(true);

    useEffect(() => {
        if (follow && at_end.current && box.current) box.current.scrollTop = box.current.scrollHeight;
    }, [text, follow]);

    return (
        <Stack
            componentRef={box as RefObject<HTMLDivElement>}
            onScroll={(e) => {
                const el = e.currentTarget;

                at_end.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
            }}
            className={twMerge(
                "w-full gap-0! items-start overflow-y-auto rounded-default bg-sunken px-3 py-2",
                follow ? "max-h-60" : "max-h-24",
            )}
        >
            <Span className="font-mono text-[12px] leading-[18px] text-ink whitespace-pre-wrap wrap-anywhere">{text}</Span>
        </Stack>
    );
}
