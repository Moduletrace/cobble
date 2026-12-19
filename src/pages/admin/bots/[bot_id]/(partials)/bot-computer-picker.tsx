import { useContext, useEffect, useState } from "react";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import Button from "@moduletrace/twui/layout/Button";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import InlineAddSelect from "@/src/components/general/inline-add-select";
import type { ComputerWithStatus } from "@/src/types";
import { BotComputersContext } from "../(data)/bot-computers-context";

type Option = Pick<ComputerWithStatus, "id" | "name">;

/** Mounted only while a crew manager has the computers modal open. */
export default function BotComputerPicker({ workspace_name }: { workspace_name?: string | null }) {
    const { computers, changing, changeAccess } = useContext(BotComputersContext);
    const [options, setOptions] = useState<Option[]>();
    const [error, setError] = useState<string>();

    useEffect(() => {
        let active = true;

        fetchApi<{}, APIResponseObject<Option>>("/api/admin/computers/computer-options", {
            method: "GET",
        }).catch(() => null).then((res) => {
            if (!active) return;

            if (res?.success) setOptions(res.payload || []);
            else setError(res?.msg || "Couldn't load the available computers.");
        });

        return () => {
            active = false;
        };
    }, []);

    const addable = options?.filter((item) => !computers.some((c) => c.id == item.id));

    return (
        <Stack className="w-full mt-2 gap-2! items-stretch">
            {addable?.length ? (
                <InlineAddSelect
                    id="conversation-add-computer"
                    noun="computer"
                    options={addable.map(({ id, name }) => ({
                        value: String(id),
                        title: name || `Computer ${id}`,
                    }))}
                    loading={Boolean(changing)}
                    onAdd={({ value }) => {
                        const name = addable.find((c) => String(c.id) == value)?.name || `Computer ${value}`;

                        if (workspace_name && !window.confirm(`Give every bot in ${workspace_name} access to ${name}?`)) return;

                        changeAccess({ action: "add", computer_id: Number(value) });
                    }}
                />
            ) : (
                <Span role={error ? "alert" : "status"} className="text-[13px] leading-[18px] text-ink-secondary">
                    {error || (options ? "No other computers available." : "Loading computers…")}
                </Span>
            )}
            <Button
                href="/admin/settings/computers"
                title="Manage computers"
                variant="ghost"
                color="gray"
                size="small"
                className="self-start"
            >
                Manage computers
            </Button>
        </Stack>
    );
}
