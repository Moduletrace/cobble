type Params = {
    error: unknown;
    /**
     * The callback this install asked the server to send the user back to.
     */
    redirect_url: string;
};

/**
 * Why an MCP server's OAuth sign-in couldn't start, in words the user can
 * act on. A server may only register callbacks it has approved (Meshy takes
 * localhost and its own list), which works in development and fails on a
 * real domain. The SDK drops the `invalid_redirect_uri` code and keeps only
 * the server's description, so that is what is read.
 */
export default function mcpOAuthStartError({ error, redirect_url }: Params) {
    const reason = error instanceof Error ? error.message : String(error);

    if (/redirect[_ -]ur[il]/i.test(reason)) {
        return `The server only accepts sign-ins from addresses it has approved, and refused this one: ${redirect_url} (it said: "${reason}"). If it takes an API key, set Authorization to Bearer token or API key header instead, or ask its provider to approve that address.`;
    }

    return `Couldn't start the sign-in: ${reason}`;
}
