import Stack from "@moduletrace/twui/layout/Stack";
import type { BotDelegation } from "@/src/types";
import BotDelegationCard from "./bot-delegation-card";

type Props = {
    delegations: BotDelegation[];
};

/**
 * The end of a conversation: the work it handed to other bots that is still
 * open, one status row per bot, so a bot that passed its work on doesn't look
 * idle. Nothing when no such work is open.
 */
export default function BotDelegations({ delegations }: Props) {
    if (!delegations.length) return null;

    return (
        <Stack aria-label="Work handed to other bots" className="w-full gap-1.5! items-stretch">
            {delegations.map((delegation) => (
                <BotDelegationCard key={delegation.ask_id} delegation={delegation} />
            ))}
        </Stack>
    );
}
