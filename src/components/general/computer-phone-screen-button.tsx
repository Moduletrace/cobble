import { useContext, type RefObject } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import { Monitor, Smartphone } from "lucide-react";
import useComputerPhoneScreen from "@/src/hooks/use-computer-phone-screen";
import { AppContext } from "@/src/pages/__root";
import isReadOnlyUser from "@/src/utils/rbac/is-read-only-user";

type Props = {
    computer_id: number;
    name: string;
    /**
     * What holds the computer's screen.
     */
    frame_ref: RefObject<HTMLElement | null>;
};

/**
 * On a phone, makes the computer's screen phone shaped so its browser fills
 * the view and sites lay out narrow, and puts it back. Off while a bot
 * works there: the screen is shared.
 */
export default function ComputerPhoneScreenButton({ computer_id, name, frame_ref }: Props) {
    const { user_types } = useContext(AppContext);
    const { fitted, busy, loading, error, toggle } = useComputerPhoneScreen({ computer_id, frame_ref });

    if (isReadOnlyUser({ user_types })) return null;

    const waits = busy && !fitted;
    const Icon = fitted ? Monitor : Smartphone;

    return (
        <Row className="md:hidden ml-2 min-w-0 gap-2! flex-nowrap items-center">
            <Button
                title={waits ? `A bot is working on ${name}` : fitted ? `Desktop size on ${name}` : `Fit ${name} to this phone`}
                type="button"
                variant="outlined"
                color="gray"
                size="small"
                loading={loading}
                disabled={waits}
                onClick={toggle}
                className="shrink-0 gap-1!"
            >
                <Icon size={14} aria-hidden />
                {fitted ? "Desktop size" : "Fit to phone"}
            </Button>
            {waits || error ? (
                <Span role={error ? "alert" : undefined} className="min-w-0 text-[13px] leading-[18px] text-ink-secondary">
                    {waits ? "A bot is working" : error}
                </Span>
            ) : null}
        </Row>
    );
}
