import assertSuperAdmin from "../access/assert-super-admin";
import deleteConnectorRouterRows from "./delete-connector-router-rows";
import grabConnectorRouter from "./grab-connector-router";

type Params = {
    user_id: number | string;
    router_id: number | string;
};

/**
 * Deletes a router with its app list and every grant of it. Its apps and
 * their accounts stay: they belong to the connection, not the router.
 * Children go first and explicitly, since foreign keys are off outside the
 * server process.
 */
export default async function deleteConnectorRouter({ user_id, router_id }: Params) {
    await assertSuperAdmin({ user_id });

    const router = await grabConnectorRouter({ router_id });

    await deleteConnectorRouterRows({ router_ids: [router.id] });

    return router;
}
