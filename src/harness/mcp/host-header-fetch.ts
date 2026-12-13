type Params = {
    /**
     * The `Host` every request names, e.g. `127.0.0.1:8931`.
     */
    host: string;
};

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/**
 * A fetch that names another host than the one it connects to: a tunnel's
 * local port leads to a server that answers only the address it listens
 * on (Playwright MCP's `--allowed-hosts`), so the request says that one.
 */
export default function hostHeaderFetch({ host }: Params): FetchLike {
    return (input, init) => {
        const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));

        headers.set("Host", host);

        return fetch(input, { ...init, headers });
    };
}
