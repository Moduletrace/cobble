import Row from "@moduletrace/twui/layout/Row";
import { Compass, Ellipsis, Library } from "lucide-react";
import SettingsRowMenu from "@/src/pages/admin/settings/(partials)/settings-row-menu";
import SettingsRowMenuItem from "@/src/pages/admin/settings/(partials)/settings-row-menu-item";
import SettingsRowMenuPanel from "@/src/pages/admin/settings/(partials)/settings-row-menu-panel";
import computerIcon from "@/src/utils/computer-icon";

type Props = {
    knowledge_count: number;
    /**
     * The computer the bot is on, named under its item.
     */
    computer?: { name?: string; connection?: string };
    /**
     * Each item shows only when it has something to open.
     */
    onKnowledge?: () => void;
    onBrowsers?: () => void;
    onComputer?: () => void;
};

/**
 * The end of the row under the composer on a phone, where only Plan and
 * the tools keep a button of their own: a three-dot menu with the rest.
 * Opens upwards, since the composer sits at the bottom of the page.
 */
export default function ComposerMoreMenu({
    knowledge_count,
    computer,
    onKnowledge,
    onBrowsers,
    onComputer,
}: Props) {
    if (!onKnowledge && !onBrowsers && !onComputer) return null;

    return (
        <Row className="ml-auto -my-1.5 shrink-0 md:hidden">
            <SettingsRowMenu title="More" position="top-right" icon={Ellipsis}>
                <SettingsRowMenuPanel>
                    {onKnowledge ? (
                        <SettingsRowMenuItem
                            icon={Library}
                            title="Knowledgebases"
                            hint={
                                knowledge_count
                                    ? String(knowledge_count)
                                    : undefined
                            }
                            onClick={onKnowledge}
                        />
                    ) : null}
                    {onBrowsers ? (
                        <SettingsRowMenuItem
                            icon={Compass}
                            title="Browser"
                            onClick={onBrowsers}
                        />
                    ) : null}
                    {onComputer ? (
                        <SettingsRowMenuItem
                            icon={computerIcon({
                                connection: computer?.connection,
                            })}
                            title="Computer"
                            hint={computer?.name}
                            onClick={onComputer}
                        />
                    ) : null}
                </SettingsRowMenuPanel>
            </SettingsRowMenu>
        </Row>
    );
}
