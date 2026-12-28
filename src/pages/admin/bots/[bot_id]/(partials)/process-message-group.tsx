import Paper from "@moduletrace/twui/elements/Paper";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import { SquareTerminal } from "lucide-react";
import type { MessageGroup } from "../(utils)/group-messages";
import CrewMessageLine from "./crew-message-line";

type Props = {
    group: MessageGroup;
};

/**
 * How a background process ended, the app's report the bot answers: on its
 * own paper like the coordinator's word, under a terminal rather than a
 * stone, since no bot said it.
 */
export default function ProcessMessageGroup({ group }: Props) {
    return (
        <Paper className="w-full p-4 gap-0! items-stretch rounded-default bg-surface dark:bg-surface border-hairline dark:border-hairline">
            <Row className="w-full gap-3! flex-nowrap items-start">
                <SquareTerminal size={20} aria-hidden className="shrink-0 text-ink-secondary" />
                <Stack className="min-w-0 grow gap-1! items-start">
                    <Span className="text-[11px] font-bold uppercase tracking-wide leading-4 text-ink-secondary">
                        Background process
                    </Span>
                    {group.messages.map((message) => (
                        <CrewMessageLine key={message.id} message={message} />
                    ))}
                </Stack>
            </Row>
        </Paper>
    );
}
