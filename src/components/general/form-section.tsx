import type { ReactNode } from "react";
import H3 from "@moduletrace/twui/layout/H3";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { twMerge } from "tailwind-merge";

type Props = {
    title: string;
    /** One or two lines on what the fields in it decide. */
    description?: ReactNode;
    /** The first section of a form has no rule above it. */
    first?: boolean;
    children: ReactNode;
};

/**
 * One titled part of a long form inside a modal: a heading, a line on
 * what it decides, then its fields, with a hairline and room above it so
 * the parts read apart.
 */
export default function FormSection({ title, description, first, children }: Props) {
    return (
        <Stack className={twMerge("w-full gap-4! items-stretch border-t border-solid border-hairline pt-5", first && "border-t-0 pt-0")}>
            <Stack className="w-full gap-1! items-stretch">
                <H3 className="text-[15px]! leading-5! tracking-normal! font-semibold text-ink">{title}</H3>
                {description ? <Span className="text-[13px] leading-[18px] text-ink-secondary">{description}</Span> : null}
            </Stack>
            {children}
        </Stack>
    );
}
