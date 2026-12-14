/**
 * Where a worker's request to the coordinator (`coordinator_requests`,
 * `request_coordinator`) stands: waiting for the super admin on its card,
 * rejected there, approved and with the coordinator, done or refused by
 * the coordinator, or failed (its run ended without an answer, failed or
 * was stopped). A pending one past `expires_at` reads expired.
 */
export const CoordinatorRequestStatuses = ["pending", "rejected", "approved", "done", "refused", "failed"] as const;

export type CoordinatorRequestStatus = (typeof CoordinatorRequestStatuses)[number];

/**
 * A request still to be settled: on its card, or with the coordinator.
 */
export const OpenCoordinatorRequestStatuses: readonly CoordinatorRequestStatus[] = ["pending", "approved"];
