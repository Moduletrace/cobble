import Span from "@moduletrace/twui/layout/Span";
import Img from "@moduletrace/twui/layout/Img";
import { Cable } from "lucide-react";
import { twMerge } from "tailwind-merge";
import IconTile from "@/src/components/general/icon-tile";

type Props = {
    logo: string;
    name: string;
    /**
     * The small mark inside a tag (a router's apps), rather than a list
     * row's avatar.
     */
    small?: boolean;
};

/**
 * An app's own logo from its provider, on the same tile the lists use for
 * icons. The tile stays put while the picture loads, and an app whose logo
 * is missing or broken shows the connector icon instead.
 */
export default function ConnectorLogo({ logo, name, small }: Props) {
    if (!logo && small) return <Cable size={14} aria-hidden className="shrink-0" />;

    if (!logo) return <IconTile Icon={Cable} />;

    return (
        <Span
            className={twMerge(
                "size-8 shrink-0 flex items-center justify-center overflow-hidden rounded-default-sm border border-solid border-hairline bg-paper p-1",
                small && "size-4 p-0 border-0 bg-transparent",
            )}
        >
            <Img
                src={logo}
                alt={name}
                className="size-full object-contain"
                imgErrComp={<Cable size={small ? 12 : 16} aria-hidden />}
            />
        </Span>
    );
}
