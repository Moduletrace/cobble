import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import Modal from "@moduletrace/twui/elements/Modal";
import Button from "@moduletrace/twui/layout/Button";
import H2 from "@moduletrace/twui/layout/H2";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import TopModalEscape from "./top-modal-escape";

type Props = {
    title: string;
    description?: string;
    /**
     * The GET route answering `{ singleRes: { log } }`.
     */
    url: string;
    onClose: () => void;
};

/**
 * The end of a process's log (a service's, a container's), read when it
 * opens and again on Refresh, shown word for word and scrolled to its end.
 */
export default function LogsModal({ title, description, url, onClose }: Props) {
    const [log, setLog] = useState<string>();
    const [error, setError] = useState<string>();
    const [loading, setLoading] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(undefined);

        const res = await fetchApi<Record<string, never>, APIResponseObject<{ log: string }>>(url, { method: "GET" }).catch(
            () => null,
        );

        setLoading(false);

        if (!res?.success || !res.singleRes) {
            setError(res?.msg || "Couldn't read the log.");
            return;
        }

        setLog(res.singleRes.log);
    }, [url]);

    useEffect(() => {
        load();
    }, [load]);

    return (
        <Modal open setOpen={(next) => !next && onClose()} className="max-w-4xl bg-paper p-6">
            <TopModalEscape onClose={onClose} />
            <Stack className="w-full gap-3! items-stretch">
                <Row className="w-full items-start gap-3! flex-nowrap">
                    <Stack className="w-full gap-1! items-stretch">
                        <H2 className="text-lg! leading-6! tracking-normal! font-bold text-ink">{title}</H2>
                        {description ? (
                            <Span className="text-[13px] leading-[18px] text-ink-secondary">{description}</Span>
                        ) : null}
                    </Stack>
                    <Button
                        type="button"
                        variant="outlined"
                        color="gray"
                        size="small"
                        title="Read the log again"
                        loading={loading}
                        onClick={load}
                        className="gap-1! shrink-0"
                    >
                        <RefreshCw size={14} aria-hidden />
                        Refresh
                    </Button>
                </Row>
                {error ? <Span className="text-[13px] leading-5 text-ink">{error}</Span> : null}
                <Stack className="w-full max-h-[60vh] overflow-auto rounded-default-sm border border-solid border-hairline bg-sunken p-3 items-stretch flex-col-reverse">
                    <Span className="block font-mono text-[12px] leading-[18px] text-ink whitespace-pre-wrap break-all">
                        {log === undefined ? "Reading..." : log || "Nothing in its log yet."}
                    </Span>
                </Stack>
            </Stack>
        </Modal>
    );
}
