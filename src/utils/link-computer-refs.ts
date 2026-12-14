import linkRefsInText from "./link-refs-in-text";

/**
 * The link target a computer ref (`computerRef`) becomes, e.g.
 * `#computer-3`. The chat's markdown renders these links as buttons that
 * switch the bot to that computer.
 */
export const ComputerRefHrefPrefix = "#computer-";

/**
 * The link target a take-over ref (`takeOverRef`) becomes, e.g.
 * `#take-over-3-browser`. The chat renders these as buttons that open the
 * computer in that mode.
 */
export const TakeOverRefHrefPrefix = "#take-over-";

/**
 * The link target a bot ref (`botRef`) becomes, e.g. `#bot-3`. The chat
 * renders these as links to that bot's conversation.
 */
export const BotRefHrefPrefix = "#bot-";

/**
 * The link target a workspace ref (`workspaceRef`) becomes, e.g.
 * `#workspace-2`. The chat renders these as links to that workspace.
 */
export const WorkspaceRefHrefPrefix = "#workspace-";

/**
 * The link target a file ref (`fileRef`) becomes, e.g. `#file-12`. The
 * chat renders these as a chip that opens the file.
 */
export const FileRefHrefPrefix = "#file-";

/**
 * The link target a media ref (`[media:12]`, a file attached to a message)
 * becomes, e.g. `#media-12`. The chat renders it as the attached file's
 * chip.
 */
export const MediaRefHrefPrefix = "#media-";

/**
 * The link target a folder ref (`folderRef`) becomes, e.g.
 * `#folder-computer%3A3%3Aseo%2Fraw`. The chat renders it as a chip that
 * opens that folder in the files browser.
 */
export const FolderRefHrefPrefix = "#folder-";

/**
 * The link target a proposal ref (`proposalRef`) becomes, e.g.
 * `#proposal-7`. The chat renders it as a chip that opens the card where
 * the super admin confirms or rejects the MCP server or tool.
 */
export const ProposalRefHrefPrefix = "#proposal-";

/**
 * The link target a hook proposal ref (`hookProposalRef`) becomes, e.g.
 * `#hook-proposal-4`. The chat renders it as a chip that opens the card
 * where the user confirms or rejects the hook.
 */
export const HookProposalRefHrefPrefix = "#hook-proposal-";

/**
 * The link target a service or container proposal ref (`infraProposalRef`)
 * becomes, e.g. `#infra-proposal-4`: the card the user confirms it from.
 */
export const InfraProposalRefHrefPrefix = "#infra-proposal-";

/**
 * The link target a worker's request to the coordinator
 * (`coordinatorRequestRef`) becomes, e.g. `#coordinator-request-4`: the
 * card the super admin approves it from.
 */
export const CoordinatorRequestRefHrefPrefix = "#coordinator-request-";

/**
 * The link target a secret ref (`secretRef`) becomes, e.g. `#secret-ref-12`.
 * The chat renders it as a masked chip with Reveal and Copy.
 */
export const SecretRefHrefPrefix = "#secret-ref-";

/**
 * The link target a secret request ref (`secretRequestRef`) becomes, e.g.
 * `#secret-request-4`. The chat renders it as a chip that opens the card
 * the user types the secret into.
 */
export const SecretRequestRefHrefPrefix = "#secret-request-";

/**
 * The link target a connect ref (`connectRef`) becomes, e.g. `#connect-7`.
 * The chat renders it as the card that opens the provider's sign-in.
 */
export const ConnectRefHrefPrefix = "#connect-";

/**
 * The kinds of ref a message can carry, as written before the colon.
 */
const RefKinds =
    "computer|take-over|bot|workspace|media|proposal|hook-proposal|infra-proposal|coordinator-request|secret|secret-request|question|suggestion|plan|graphic|room|task|setting|file|folder|connect";

/**
 * A code span holding nothing but one ref (`` `[file:12]` ``): bots often
 * quote refs that way, and it still means the ref.
 */
const LoneRefInCode = new RegExp(`(?<!\`)(\`{1,2})[ \\t]*(\\[(?:${RefKinds}):[^\\]\`\\n]+\\])[ \\t]*\\1(?!\`)`, "g");

/**
 * Fenced code blocks (closed or still open at the end) and inline code
 * spans, kept apart so refs inside them stay as written.
 */
const CodeParts = /(```[\s\S]*?(?:```|$)|~~~[\s\S]*?(?:~~~|$)|`[^`\n]+`)/g;

/**
 * The message split into its code parts (odd indexes) and the text around
 * them (even indexes), a ref quoted alone in a code span unwrapped into
 * the text. The renderer links refs in the text parts only.
 */
function splitRefParts({ text }: { text: string }) {
    return text
        .replace(LoneRefInCode, (_, _ticks: string, ref: string) => ref)
        .split(CodeParts);
}

/**
 * The parts of a message the renderer links refs in: what a reader sees
 * as a chip or card, never the refs written inside longer code. Kept apart
 * (never joined) so text on either side of a code span can't merge into a
 * ref that was never written.
 */
export function liveRefParts({ text }: { text: string }): string[] {
    return splitRefParts({ text }).filter((_, index) => index % 2 == 0);
}

/**
 * Turns the refs in a message into markdown links the chat swaps for
 * buttons, chips and cards (`linkRefsInText`). A ref quoted alone in a code
 * span counts as the ref; one inside longer code (a span with other text, a
 * fenced block) stays literal text, since a link there would only show as
 * markdown.
 */
export default function linkComputerRefs({ text }: { text: string }) {
    return splitRefParts({ text })
        .map((part, index) => (index % 2 ? part : linkRefsInText({ text: part })))
        .join("");
}
