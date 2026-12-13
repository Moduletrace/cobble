import BunSQLite from "@moduletrace/bun-sqlite";
import type {
    BUN_SQLITE_COBBLE_HARNESS_PROVIDERS,
    BunSQLiteTables,
} from "@/db/types/db";
import { cliConfigured, cliStatus } from "@/src/harness/providers/cli/client";
import createKeyLock from "@/src/utils/create-key-lock";
import { CliDefaultLoginKinds, isCliProvider, type HarnessProviderKind } from "@/src/dict/harness-provider-dict";
import type { HarnessParameterKey } from "@/src/dict/harness-parameter-dict";
import grabProviderPreset from "@/src/harness/providers/grab-provider-preset";
import AppError from "@/src/utils/app-error";
import { encrypt } from "@/src/utils/crypt";
import grabHarnessProviders from "./grab-harness-providers";

type Params = {
    /**
     * Updates this provider; adds one when not given.
     */
    provider_id?: number;
    kind: HarnessProviderKind;
    name?: string;
    base_url?: string;
    /**
     * A new key. Left out keeps the saved one.
     */
    api_key?: string;
    clear_key?: boolean;
    /**
     * The window its models are given when it lists none of its own. Zero
     * leaves them unknown.
     */
    context_length?: number;
    /**
     * The generation settings its models are offered. Left out follows its
     * preset or host; an empty array means it takes none.
     */
    parameters?: HarnessParameterKey[];
    enabled: boolean;
    /**
     * A new CLI provider's account: the folder the app named when it signed
     * in (`cli-login`). Left out, the row uses the companion's default
     * login. Never changed on an existing row.
     */
    cli_account?: string;
};

/**
 * Adds or updates a model provider. The key is encrypted before it's
 * stored and never read back to the client. Returns the provider row.
 */
const locks = createKeyLock();
export default function saveHarnessProvider(params: Params) {
    return isCliProvider(params.kind)
        ? locks.run({ key: params.kind, task: () => save(params) })
        : save(params);
}

async function save({
    provider_id,
    kind,
    name,
    base_url,
    api_key,
    clear_key,
    context_length,
    parameters,
    enabled,
    cli_account,
}: Params) {
    const preset = grabProviderPreset({ kind });
    const final_base_url = (base_url || preset.base_url).trim().replace(/\/+$/, "");

    const cli = isCliProvider(kind);
    if (cli) {
        if (base_url || api_key || clear_key || parameters?.length || context_length)
            throw new AppError("CLI providers use the companion's sign-in and model settings.");
        if (enabled && !cliConfigured()) throw new AppError("CLI support is unavailable on this installation.");
        if (!provider_id && isCliProvider(kind)) {
            const rows = await grabHarnessProviders();
            if (cli_account) {
                // One row per account, and only one that has really signed in.
                if (rows.some((row) => row.cli_account === cli_account))
                    throw new AppError("That account is already added.");
                const info = await cliStatus(kind, true, cli_account).catch(() => undefined);
                if (!info?.authenticated) throw new AppError("Sign in to this account before adding it.");
            } else if (!CliDefaultLoginKinds.includes(kind)) {
                throw new AppError("Sign in to this account before adding it.");
            } else if (rows.some((row) => row.kind === kind && !row.cli_account)) {
                // The default login can back one row only; more accounts sign in to folders of their own.
                throw new AppError("This CLI provider is already configured. Sign in from Add a provider to add another account.");
            }
        }
        clear_key = true;
        parameters = [];
    }
    if (!cli && cli_account) throw new AppError("Only CLI providers have an account.");
    if (!cli && !/^https?:\/\/[^\s/]+/i.test(final_base_url)) {
        throw new AppError(`Enter the provider's API address, starting with http:// or https://.`);
    }

    const existing = provider_id
        ? (await grabHarnessProviders({ provider_id }))[0]
        : undefined;

    if (existing && existing.kind !== kind && (cli || isCliProvider(existing.kind)))
        throw new AppError("Create a separate provider to switch transports.");

    if (provider_id && !existing) {
        throw new AppError(`Provider not found.`);
    }

    const key_update = api_key?.trim()
        ? { api_key: await encrypt(api_key.trim()) }
        : clear_key
          ? { api_key: "" }
          : {};

    const data: BUN_SQLITE_COBBLE_HARNESS_PROVIDERS = {
        kind: preset.value,
        name: name?.trim() || (cli && !existing ? await nextCliName({ title: preset.title }) : preset.title),
        base_url: final_base_url,
        enabled: enabled ? 1 : 0,
        /**
         * The row type spells an empty INTEGER as `""`, but a window is
         * cleared with null (the plugin binds it as NULL).
         */
        context_length: (context_length && context_length > 0 ? context_length : null) as number,
        parameters: (parameters ? JSON.stringify(parameters) : null) as string,
        ...key_update,
        ...(cli && !existing && cli_account ? { cli_account } : {}),
    };

    if (existing?.id) {
        const res = await BunSQLite.update<
            BUN_SQLITE_COBBLE_HARNESS_PROVIDERS,
            (typeof BunSQLiteTables)[number]
        >({
            table: "harness_providers",
            data,
            targetId: existing.id,
        });

        if (!res.success) {
            throw new Error(`Couldn't save the provider: ${res.msg}`);
        }

        return (await grabHarnessProviders({ provider_id: existing.id }))[0]!;
    }

    const res = await BunSQLite.insert<
        BUN_SQLITE_COBBLE_HARNESS_PROVIDERS,
        (typeof BunSQLiteTables)[number]
    >({
        table: "harness_providers",
        data: [data],
    });

    const new_id = res.singleRes?.id || res.postInsertReturn?.insertId;

    if (!res.success || !new_id) {
        throw new Error(`Couldn't add the provider: ${res.msg}`);
    }

    return (await grabHarnessProviders({ provider_id: new_id }))[0]!;
}

/**
 * A second account of the same CLI left unnamed is "Claude Code 2", so the
 * model picker never shows two providers by one name.
 */
async function nextCliName({ title }: { title: string }) {
    const names = new Set((await grabHarnessProviders()).map((row) => row.name));
    if (!names.has(title)) return title;
    let n = 2;
    while (names.has(`${title} ${n}`)) n++;
    return `${title} ${n}`;
}
