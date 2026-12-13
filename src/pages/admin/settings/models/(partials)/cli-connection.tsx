import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Copy, Globe, GlobeCheckIcon } from "lucide-react";
import Input from "@moduletrace/twui/form/Input";
import Select from "@moduletrace/twui/form/Select";
import Link from "@moduletrace/twui/layout/Link";
import P from "@moduletrace/twui/layout/P";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Button from "@moduletrace/twui/layout/Button";
import Stack from "@moduletrace/twui/layout/Stack";
import fetchApi from "@moduletrace/twui/utils/fetch/fetchApi";
import type { APIResponseObject } from "@moduletrace/bunext/types";
import type {
    LoginRequest,
    LoginResult,
} from "@/packages/cli-provider-protocol/login";
import { services as cliServices } from "@/packages/cli-provider-protocol";
import {
    CliServiceTitles,
    cliTitle,
    type CliProviderKind,
} from "@/src/dict/harness-provider-dict";

type Provider = CliProviderKind;
type Model = { id: number; slug: string };

/**
 * The account a sign-in is for: a saved row's own (`provider_id`), or the
 * one the server made when a new sign-in started (`account`).
 */
type Target = { provider_id?: number; account?: string };
type LoginReply = LoginResult & { account?: string };

function send(body: LoginRequest, target: Target) {
    return fetchApi<LoginRequest & Target, APIResponseObject<LoginReply>>(
        "/api/admin/harness/cli-login",
        {
            method: "POST",
            body: { ...body, ...(target.provider_id ? { provider_id: target.provider_id } : target.account ? { account: target.account } : {}) },
        },
    );
}

export default function CliConnection({
    kind,
    editing,
    provider_id,
    onConnected,
    onSignedIn,
    onPending,
}: {
    kind: Provider;
    editing: boolean;
    /** The saved row being edited: its own account signs in and out. */
    provider_id?: number;
    /** Saves a new provider once its account has signed in, naming that account. */
    onConnected?: (account?: string) => Promise<void>;
    onSignedIn: (connected: boolean) => void;
    onPending: (pending: boolean) => void;
}) {
    const [models, setModels] = useState<Model[]>([]);
    const [loading, setLoading] = useState(true);
    const [available, setAvailable] = useState(false);
    const [opened, setOpened] = useState(false);
    const [message, setMessage] = useState("");
    const [connected, setConnected] = useState(false);
    const [challenge, setChallenge] = useState<LoginResult>();
    const [code, setCode] = useState("");
    const [copied, setCopied] = useState(false);
    // Polling spans renders. Save the latest name and enabled setting on completion.
    const saveAfterLogin = useRef(onConnected);
    useEffect(() => { saveAfterLogin.current = onConnected; }, [onConnected]);
    const revision = useRef(0);
    // A new sign-in's account, made by the server at `start`.
    const account = useRef<string | undefined>(undefined);
    const target = (): Target => (provider_id ? { provider_id } : { account: account.current });
    const flow = useRef<string | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const title = cliTitle(kind);
    // A new sign-in picks what the account is for; a saved row keeps its own.
    const services = provider_id ? undefined : cliServices[kind];
    const [service, setService] = useState<string | undefined>(services?.[0]);
    useEffect(() => setService(services?.[0]), [kind]);

    function cancel() {
        const id = flow.current;
        flow.current = null;
        if (timer.current) clearTimeout(timer.current);
        if (id) void send({ action: "cancel", provider: kind, id }, target());
    }
    useEffect(() => cancel, [kind]);
    useEffect(() => onSignedIn(connected && available && !loading), [connected, available, loading, onSignedIn]);
    useEffect(() => onPending(!!challenge), [challenge, onPending]);

    useEffect(() => {
        void check(true);
    }, [kind]);

    async function check(initial = false) {
        setLoading(true);
        try {
            const response = await fetchApi<
                { kind: Provider },
                APIResponseObject<{ models: Model[] }>
            >("/api/admin/harness/cli-status", {
                method: "POST",
                body: { kind, ...target() },
            });
            // The status route returns models (even an empty list) for a ready, signed-out CLI.
            const ready = !!response.singleRes;
            setAvailable(ready);
            setConnected(!!response.success);
            setModels(response.singleRes?.models ?? []);
            if (!editing && response.success) {
                setMessage(`Signed in to ${title}. Select Add provider to save it and sync its models.`);
            } else {
                setMessage(initial && ready && !response.success ? "" : response.msg || "Connection check failed.");
            }
        } catch {
            setAvailable(false);
            setMessage("Unable to check sign-in availability. Try again.");
        } finally {
            setLoading(false);
        }
    }

    async function advance(body: LoginRequest) {
        const turn = ++revision.current;
        const response = await send(body, target());
        if (body.id !== flow.current || revision.current !== turn) return;
        const next = response.singleRes;
        if (!provider_id && next?.account) account.current = next.account;
        if (next && ["starting", "waiting", "checking"].includes(next.state)) {
            setChallenge(next);
            timer.current = setTimeout(
                () =>
                    void advance({
                        action: "poll",
                        provider: kind,
                        id: body.id,
                    }),
                1500,
            );
            return;
        }
        flow.current = null;
        setChallenge(undefined);
        setCode("");
        if (next?.state === "connected") {
            // Only a completed interactive login can add a new provider.
            // Status checks and reconnecting an existing row never create one.
            if (!saveAfterLogin.current) return check();
            setConnected(true);
            setLoading(true);
            try {
                await saveAfterLogin.current(account.current);
            } finally {
                setLoading(false);
            }
            return;
        }
        if (next?.state === "signed_out") {
            setConnected(false);
            setModels([]);
            setMessage("Signed out.");
        } else if (next?.state === "busy") {
            setMessage(
                "A connection is already in progress. Finish it or try again later.",
            );
        } else
            setMessage(
                response.msg || "Sign-in failed or expired. Please try again.",
            );
    }

    function start() {
        if (
            connected &&
            !window.confirm(
                `Sign out of ${title} for all bots and scheduled work?`,
            )
        )
            return;
        // getRandomValues also works on a LAN install served over HTTP.
        const id = Array.from(
            crypto.getRandomValues(new Uint8Array(16)),
            (byte) => byte.toString(16).padStart(2, "0"),
        ).join("");
        flow.current = id;
        // A new sign-in always gets a fresh account from the server.
        if (!provider_id) account.current = undefined;
        setMessage("");
        setCopied(false);
        setOpened(false);
        setChallenge({ state: "starting" });
        void advance(connected
            ? { action: "logout", provider: kind, id }
            : { action: "start", provider: kind, id, ...(service ? { service } : {}) });
    }

    function submitCode() {
        if (!flow.current || !code.trim() || !challenge?.paste) return;
        if (timer.current) clearTimeout(timer.current);
        setChallenge({ state: "checking" });
        void advance({
            action: "confirm",
            provider: kind,
            id: flow.current,
            code: code.trim(),
        });
        setCode("");
    }

    async function testModel(model_id: number, slug: string) {
        if (
            !window.confirm(
                `Send a short test to ${slug}? This can consume your provider allowance.`,
            )
        )
            return;
        setLoading(true);
        try {
            const response = await fetchApi<
                { model_id: number },
                APIResponseObject<Record<string, never>>
            >("/api/admin/harness/test-cli-provider", {
                method: "POST",
                body: { model_id },
            });
            setMessage(response.msg || "Model test failed.");
        } finally {
            setLoading(false);
        }
    }

    const signInLink = challenge?.link ? (
        <Link
            onClick={() => setOpened(true)}
            showArrow
            arrowSize={16}
            className="font-bold text-ink"
            href={challenge.link}
            target="_blank"
            rel="noopener noreferrer"
        >
            Sign in with {title}
        </Link>
    ) : null;
    // A page that ends with a code to paste back: open it first, then the field shows.
    if (challenge?.paste && signInLink && !opened) return signInLink;

    return (
        <Stack className="gap-3! items-stretch text-sm text-ink-secondary">
            {!challenge && !connected && services && (
                <Select
                    id={`cli-service-${kind}`}
                    title="Account type"
                    label="Account type"
                    showLabel
                    options={services.map((value) => ({
                        value,
                        title: CliServiceTitles[value] ?? value,
                        default: value === service,
                    }))}
                    changeHandler={(next) => setService(String(next))}
                />
            )}
            {!challenge ? (
                <Row className="gap-2!">
                    {(!connected || editing) && <Button
                        type="button"
                        title={connected ? "Sign out" : `Connect ${title}`}
                        size="small"
                        variant={connected ? "ghost" : "outlined"}
                        disabled={loading || !available}
                        onClick={start}
                        beforeIcon={connected ? <GlobeCheckIcon /> : <Globe />}
                    >
                        {connected ? "Sign out" : `Connect ${title}`}
                    </Button>}
                    <Button
                        type="button"
                        title="Check connection"
                        size="small"
                        variant="outlined"
                        color="gray"
                        loading={loading}
                        disabled={loading}
                        onClick={() => check()}
                    >
                        Check connection
                    </Button>
                </Row>
            ) : (
                <Stack className="w-full gap-3! rounded-default bg-sunken p-3">
                    {challenge.link ? (
                        <>
                            {signInLink}
                            {challenge.deviceCode && (
                                <>
                                    <P noMargin>
                                        Enter this one-time code on the
                                        sign-in page.
                                    </P>
                                    <Button
                                        type="button"
                                        title="Copy one-time code"
                                        size="small"
                                        variant="outlined"
                                        onClick={() =>
                                            navigator.clipboard
                                                .writeText(
                                                    challenge.deviceCode!,
                                                )
                                                .then(
                                                    () => setCopied(true),
                                                    () => setCopied(false),
                                                )
                                        }
                                    >
                                        <Span className="select-all font-mono tracking-widest">
                                            {challenge.deviceCode}
                                        </Span>
                                        {copied ? (
                                            <CheckCircle2 size={16} />
                                        ) : (
                                            <Copy size={16} />
                                        )}
                                    </Button>
                                </>
                            )}
                            {challenge.paste && (
                                <Stack className="w-full gap-2!">
                                    <P noMargin>
                                        When the page gives you a code, or
                                        ends on an address that doesn't load,
                                        paste it here.
                                    </P>
                                    <Row className="w-full flex-nowrap gap-2!">
                                        <Input
                                            label="Confirmation code"
                                            aria-label="Confirmation code"
                                            value={code}
                                            type="password"
                                            autoComplete="one-time-code"
                                            maxLength={2048}
                                            wrapperWrapperProps={{
                                                className: "min-w-0 grow",
                                            }}
                                            placeholder="Confirmation code"
                                            onChange={(event) =>
                                                setCode(event.target.value)
                                            }
                                            onKeyDown={(event) => {
                                                if (event.key === "Enter") {
                                                    event.preventDefault();
                                                    submitCode();
                                                }
                                            }}
                                        />
                                        <Button
                                            type="button"
                                            title="Confirm"
                                            size="small"
                                            onClick={submitCode}
                                            disabled={!code.trim()}
                                        >
                                            Confirm
                                        </Button>
                                    </Row>
                                </Stack>
                            )}
                        </>
                    ) : null}
                    <Row className="w-full justify-between gap-2!">
                        <Span role="status">
                            {connected
                                ? "Signing out…"
                                : challenge.link
                                  ? "Waiting for confirmation…"
                                  : "Connecting…"}
                        </Span>
                        <Button
                            type="button"
                            title="Cancel connection"
                            variant="ghost"
                            size="small"
                            onClick={() => {
                                cancel();
                                setCode("");
                                setChallenge(undefined);
                            }}
                        >
                            Cancel
                        </Button>
                    </Row>
                </Stack>
            )}
            {!editing && !connected && !challenge && available && (
                <P noMargin>Signing in adds {title} and syncs its models automatically.</P>
            )}
            {message && (
                <P noMargin role="status" className="wrap-anywhere">
                    {message}
                </P>
            )}
            {editing && models.map(({ id, slug }) => (
                <Button
                    key={id}
                    type="button"
                    title={`Test ${slug}`}
                    variant="outlined"
                    size="small"
                    disabled={loading || !!challenge}
                    onClick={() => testModel(id, slug)}
                >
                    Test {slug} (uses allowance)
                </Button>
            ))}
            <P noMargin className="text-xs">
                Text only. Scheduled work also uses your account’s allowance.
            </P>
        </Stack>
    );
}
