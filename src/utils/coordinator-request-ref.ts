type Params = {
    id: number | string;
};

/**
 * How a worker's request to the coordinator is named in a message:
 * `[coordinator-request:4]`. The chat shows it as the card the super admin
 * approves or rejects it from.
 */
export default function coordinatorRequestRef({ id }: Params) {
    return `[coordinator-request:${id}]`;
}
