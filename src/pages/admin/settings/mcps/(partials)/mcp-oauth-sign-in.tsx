import { useState } from "react";
import Button from "@moduletrace/twui/layout/Button";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import openSignInTab from "../(functions)/open-sign-in-tab";
import postAdminApi from "@/src/layouts/bots/(functions)/post-admin-api";
import type { McpServersOverviewPayload, PublicMcpServer } from "@/src/types";

type Props = {
    /**
     * The saved server. A new one has to be saved before it can sign in.
     */
    server?: PublicMcpServer;
    /**
     * Whether the form's URL or authorization differ from what's saved,
     * which the sign-in would not be for.
     */
    changed: boolean;
    disabled?: boolean;
    onSignedOut: (overview: McpServersOverviewPayload, msg: string) => void;
};

/**
 * The OAuth choice's body: whether the server is signed in, and the buttons
 * to sign in (sending the user to the server's own page, which brings them
 * back to the MCPs settings) or sign out.
 */
export default function McpOauthSignIn({ server, changed, disabled, onSignedOut }: Props) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const signed_in = Boolean(server?.oauth_signed_in_at) && !changed;
    const ready = Boolean(server?.id) && server?.auth_scheme == "oauth" && !changed;

    const signIn = async () => {
        if (!server || busy) return;

        setBusy(true);
        setError(undefined);

        const tab = openSignInTab();
        const res = await postAdminApi<{ authorization_url: string }>({
            path: "mcps/start-mcp-oauth",
            body: { mcp_server_id: server.id },
        });

        if (!res.success || !res.singleRes) {
            tab.close();
            setBusy(false);
            setError(res.msg || "Couldn't start the sign-in.");
            return;
        }

        tab.go(res.singleRes.authorization_url);
        setBusy(false);
    };

    const signOut = async () => {
        if (!server || busy) return;

        setBusy(true);
        setError(undefined);

        const res = await postAdminApi<McpServersOverviewPayload>({
            path: "mcps/disconnect-mcp-oauth",
            body: { mcp_server_id: server.id },
        });

        setBusy(false);

        if (!res.success || !res.singleRes) {
            setError(res.msg || "Couldn't sign out.");
            return;
        }

        onSignedOut(res.singleRes, res.msg || "Signed out.");
    };

    return (
        <Stack className="gap-2! items-stretch">
            <Span className="text-[13px] leading-[18px] text-ink-secondary">
                {signed_in
                    ? "Signed in. Bots use that sign-in, and it's refreshed when it runs out."
                    : ready
                      ? "Not signed in. It opens the server's own page in a new tab to allow access."
                      : "Save the server with this choice first, then sign in. The sign-in is kept on the saved server."}
            </Span>
            <Row className="gap-2! items-center">
                <Button
                    title={signed_in ? "Sign in again" : "Sign in"}
                    type="button"
                    variant="outlined"
                    color="gray"
                    size="small"
                    loading={busy}
                    disabled={!ready || busy || disabled}
                    onClick={signIn}
                >
                    {signed_in ? "Sign in again" : "Sign in"}
                </Button>
                {signed_in ? (
                    <Button
                        title="Forget this server's sign-in"
                        type="button"
                        variant="ghost"
                        color="gray"
                        size="small"
                        disabled={busy || disabled}
                        onClick={signOut}
                    >
                        Sign out
                    </Button>
                ) : null}
            </Row>
            {error ? <Span className="text-[13px] leading-[18px] text-ink whitespace-pre-wrap break-words">{error}</Span> : null}
        </Stack>
    );
}
