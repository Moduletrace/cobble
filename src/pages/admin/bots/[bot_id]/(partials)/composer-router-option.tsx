import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { Check } from "lucide-react";
import { twMerge } from "tailwind-merge";
import type { ConnectorRouterRecord } from "@/src/types";

type Props = {
    router: ConnectorRouterRecord;
    picked: boolean;
    onPick: () => void;
};

/**
 * One router the composer's router picker lists: its name and its apps.
 */
export default function ComposerRouterOption({ router, picked, onPick }: Props) {
    const apps = router.apps.map((app) => app.name).join(", ");

    return (
        <Button
            title={router.name}
            type="button"
            variant="ghost"
            color="gray"
            onClick={onPick}
            className={twMerge("w-full justify-start! rounded-none! px-3! py-1.5!", picked && "bg-sunken!")}
        >
            <Row className="w-full gap-2.5! flex-nowrap items-center">
                <Stack className="grow min-w-0 items-start gap-0!">
                    <Span className="text-sm leading-5 truncate w-full text-left text-ink">{router.name}</Span>
                    <Span className="text-xs leading-4 truncate w-full text-left text-ink-secondary">
                        {apps || "No apps"}
                    </Span>
                </Stack>
                {picked ? <Check size={14} aria-hidden /> : null}
            </Row>
        </Button>
    );
}
