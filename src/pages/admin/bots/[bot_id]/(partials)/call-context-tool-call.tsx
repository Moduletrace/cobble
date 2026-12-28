import TraceBlock from "./trace-block";

type Props = {
    name: string;
    arguments: string;
};

/**
 * A tool call an earlier turn made, as this call's context carried it.
 */
export default function CallContextToolCall({ name, arguments: sent }: Props) {
    return <TraceBlock label={`Called ${name}`} kind="code" text={sent || "{}"} />;
}
