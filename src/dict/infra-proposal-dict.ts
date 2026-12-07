/**
 * What a bot may propose for a person to confirm from a card in the chat
 * (`infra_proposals`, `[infra-proposal:ID]`): a service on a computer
 * (confirmed by a crew manager) or a custom container (by the super
 * admin), a change to one, or deleting one. Nothing is saved, started,
 * pulled or deleted until they confirm.
 */
export const InfraProposalKinds = [
    { title: "Service", value: "service" },
    { title: "Container", value: "container" },
] as const;

export type InfraProposalKind = (typeof InfraProposalKinds)[number]["value"];

export const InfraProposalActions = [
    { title: "Create", value: "create" },
    { title: "Change", value: "change" },
    { title: "Delete", value: "delete" },
] as const;

export type InfraProposalAction = (typeof InfraProposalActions)[number]["value"];
