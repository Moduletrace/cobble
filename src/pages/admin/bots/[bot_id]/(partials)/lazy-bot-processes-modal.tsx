import { lazy, Suspense, type ComponentProps } from "react";

/**
 * The background processes' list, output and Stop are only needed once the
 * bar is opened, so they load as their own chunk rather than with the
 * conversation.
 */
const BotProcessesModal = lazy(() => import("./bot-processes-modal"));

type Props = ComponentProps<typeof BotProcessesModal>;

/**
 * `BotProcessesModal` with the same props, rendering nothing while closed.
 */
export default function LazyBotProcessesModal(props: Props) {
    if (!props.open) return null;

    return (
        <Suspense fallback={null}>
            <BotProcessesModal {...props} />
        </Suspense>
    );
}
