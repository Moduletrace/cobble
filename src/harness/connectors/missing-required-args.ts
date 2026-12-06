type Params = {
    schema: Record<string, unknown>;
    args: Record<string, unknown>;
};

/**
 * The arguments a tool's schema requires that a call left out, so the
 * router can send the call back before it costs an action: the provider
 * would bill the call and then refuse it.
 */
export default function missingRequiredArgs({ schema, args }: Params): string[] {
    const required = Array.isArray(schema?.required) ? (schema.required as unknown[]) : [];

    return required
        .filter((key): key is string => typeof key == "string")
        .filter((key) => args[key] === undefined || args[key] === null || args[key] === "");
}
