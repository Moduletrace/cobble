type Params = {
    id: number | string;
};

/**
 * How a service or container proposal is named in a message:
 * `[infra-proposal:4]`. The chat shows it as the card the user confirms
 * it from.
 */
export default function infraProposalRef({ id }: Params) {
    return `[infra-proposal:${id}]`;
}
