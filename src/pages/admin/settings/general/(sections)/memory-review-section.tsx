import { useContext } from "react";
import { AppContext } from "@/src/pages/__root";
import isPassThroughUser from "@/src/utils/rbac/is-pass-through-user";
import SettingsGroup from "../../(partials)/settings-group";
import MemoryReviewForm from "../(partials)/memory-review-form";

/**
 * Whether bots remember by themselves once a conversation goes quiet.
 * Only the super admin sees it: it costs every user's chats a model call.
 */
export default function MemoryReviewSection() {
    const { pageProps } = useContext(AppContext);

    if (!isPassThroughUser({ user_types: pageProps?.user_types })) return null;

    return (
        <SettingsGroup
            title="Memory"
            description="Once a conversation has been quiet for 10 minutes, the bot reads it once for something you said that later conversations need, and saves it to its memory. The message it came from shows what was saved, with an Undo."
            id="memory"
        >
            <MemoryReviewForm setting={pageProps?.memory_review} />
        </SettingsGroup>
    );
}
