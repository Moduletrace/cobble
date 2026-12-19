import { useContext } from "react";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import type { ComputerWithStatus } from "@/src/types";
import { BotComputersContext } from "../(data)/bot-computers-context";
import BotComputerOption from "./bot-computer-option";

type Props = {
    name: string;
    can_switch: boolean;
    /** Only the modal offers removal, and only for the grants it owns. */
    manage?: "bot" | "workspace";
    onOpen?: () => void;
};

/** The checked computer, switch and viewer shared by the modal and tools tab. */
export default function BotComputerList({ name, can_switch, manage, onOpen }: Props) {
    const { computers, changing, switchComputer, changeAccess, openComputer } =
        useContext(BotComputersContext);
    const can_pick = can_switch && computers.length > 1 && !changing;

    const remove = ({ computer }: { computer: ComputerWithStatus }) => {
        const label = computer.name || `Computer ${computer.id}`;
        const question = manage == "workspace"
            ? `Remove ${label} from ${name}? This affects every bot in the workspace.`
            : `Remove ${name}'s direct access to ${label}?`;

        if (window.confirm(question)) {
            changeAccess({ action: "remove", computer_id: Number(computer.id) });
        }
    };

    if (!computers.length) {
        return (
            <Span className="mt-2 text-[13px] leading-[18px] text-ink-secondary">
                No computers assigned yet.
            </Span>
        );
    }

    return (
        <Stack
            role={can_pick ? "radiogroup" : undefined}
            aria-label={`${name}'s computers`}
            className="w-full mt-2 py-1 gap-0! items-stretch rounded-default border border-solid border-hairline bg-surface"
        >
            {computers.map((computer, index) => (
                <BotComputerOption
                    key={computer.id}
                    computer={computer}
                    current={index == 0}
                    can_pick={can_pick}
                    onPick={() => switchComputer({ computer_id: Number(computer.id) })}
                    onOpen={() => {
                        onOpen?.();
                        openComputer({ computer_id: Number(computer.id) });
                    }}
                    inherited={manage == "bot" && !computer.direct_access}
                    busy={Boolean(changing)}
                    removing={changing?.action == "remove" && changing.computer_id == computer.id}
                    onRemove={
                        manage && (manage == "workspace" || computer.direct_access)
                            ? () => remove({ computer })
                            : undefined
                    }
                />
            ))}
        </Stack>
    );
}
