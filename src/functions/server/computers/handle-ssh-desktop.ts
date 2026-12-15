import type { Server } from "bun";
import userAuth from "@/src/functions/backend/auth/user-auth";
import grabUserComputer from "@/src/functions/backend/db/computers/grab-user-computer";
import isSameOriginUpgrade from "@/src/utils/is-same-origin-upgrade";
import type { WebSocketSession } from "@/src/websocket/types";

type Params = {
    req: Request;
    server: Server<WebSocketSession>;
};

const path = /^\/computers\/(\d+)\/ssh-desktop\/?$/;

/**
 * The authentication for an SSH computer's screen websocket: anyone who
 * reaches the computer, as with a Docker computer's Browser view (the
 * shell stays crew managers').
 */
export default async function handleSshDesktop({ req, server }: Params): Promise<Response | undefined> {
    if (!isSameOriginUpgrade({ req })) {
        return new Response("Forbidden", { status: 403 });
    }

    const session = await userAuth({ req });

    if (!session.user?.id) {
        return new Response("Unauthorized", { status: 401 });
    }

    const computer_id = Number(path.exec(new URL(req.url).pathname)?.[1] || 0);
    const computer = computer_id ? await grabUserComputer({ computer_id, user_id: session.user.id }) : null;

    if (!computer || computer.connection != "ssh") {
        return new Response("Not Found", { status: 404 });
    }

    const upgraded = server.upgrade(req, {
        data: {
            user: session.user,
            user_types: session.user_types ?? [],
            ssh_desktop: { computer_id },
        } satisfies WebSocketSession,
    });

    if (!upgraded) {
        return new Response("Upgrade failed", { status: 400 });
    }
}
