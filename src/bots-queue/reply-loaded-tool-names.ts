type Params = {
    has_open_plan?: boolean;
    has_task_thread?: boolean;
    has_coordinator_request?: boolean;
    is_crew_request?: boolean;
};

/**
 * The bot's own tools a reply carries from its first turn: the reads it
 * reaches for most, `create_graphic` (whose description is what makes a bot
 * draw at all), and what this conversation is already about. Everything else
 * in a family (`ToolGroups`) is listed by name and loaded with `load_tools`:
 * of 354 replies measured, 91% used one family or none, while all of them
 * together were over half of every prompt.
 */
export default function replyLoadedToolNames({
    has_open_plan,
    has_task_thread,
    has_coordinator_request,
    is_crew_request,
}: Params): string[] {
    return [
        "list_tasks",
        "list_files",
        "read_file",
        "search_computers",
        "create_graphic",
        ...(has_open_plan ? ["update_plan", "complete_plan_step"] : []),
        ...(has_task_thread ? ["update_task"] : []),
        ...(has_coordinator_request ? ["answer_coordinator_request"] : []),
        ...(is_crew_request ? ["update_requester"] : []),
    ];
}
