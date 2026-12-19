import { useId, useRef, useState, useEffect, type RefObject } from "react";
import { createPortal } from "react-dom";
import useAnchoredList from "../(hooks)/use-anchored-list";
import { ChevronDown, Search } from "lucide-react";
import { twMerge } from "tailwind-merge";
import ProviderPickerOption from "./provider-picker-option";
import ProviderPickerTab from "./provider-picker-tab";
import Input from "@moduletrace/twui/form/Input";
import { ProviderIcon } from "@/src/components/general/provider-icon";
import P from "@moduletrace/twui/layout/P";
import Row from "@moduletrace/twui/layout/Row";
import Span from "@moduletrace/twui/layout/Span";
import Stack from "@moduletrace/twui/layout/Stack";
import Button from "@moduletrace/twui/layout/Button";
import { isCliProvider } from "@/src/dict/harness-provider-dict";

type Option = { value: string; title: string; kind?: string; shared?: boolean };
type Props = {
    id: string;
    options: Option[];
    value: string;
    onChange: (value: string) => void;
    selectFirstOnTabChange?: boolean;
    reset: { title: string; onClick: () => void; disabled?: boolean; status?: string };
};

export default function ProviderPicker({
    id,
    options,
    value,
    onChange,
    selectFirstOnTabChange,
    reset,
}: Props) {
    const uid = useId();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [index, setIndex] = useState(0);
    const [tab, setTab] = useState<string>();
    const input = useRef<HTMLInputElement>(null);
    const field = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const current = options.find((option) => option.value === value);
    const groups = [
        {
            title: "API",
            items: options.filter((o) => !o.shared && !isCliProvider(o.kind)),
        },
        {
            title: "CLI",
            items: options.filter((o) => !o.shared && isCliProvider(o.kind)),
        },
    ].filter((group) => group.items.length);
    const selected = groups.find((group) =>
        group.items.some((o) => o.value === value),
    );
    const active =
        groups.find((group) => group.title === tab) ?? selected ?? groups[0];
    const visible = [
        ...options.filter((o) => o.shared),
        ...(active?.items ?? []),
    ].filter((option) =>
        [option.title, option.kind]
            .join(" ")
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
    );
    const highlighted = visible[index];

    // On the body, not under the field: a modal's scroll box would cut it off.
    useAnchoredList({ open, anchor: field, list });

    useEffect(() => {
        if (open)
            document
                .getElementById(uid + "-item-" + index)
                ?.scrollIntoView({ block: "nearest" });
    }, [index, open, uid, tab, query]);

    function close() {
        setOpen(false);
        setQuery("");
        setTab(undefined);
        setIndex(0);
    }
    function choose(option: Option) {
        close();
        input.current?.blur();
        if (option.value !== value) onChange(option.value);
    }
    function switchTab(group: typeof active) {
        if (!group || group === active) return;
        setQuery("");
        setIndex(0);
        // Filtering a saved configuration must never reset its model or backups.
        if (selectFirstOnTabChange) onChange(group.items[0]!.value);
        else setTab(group.title);
        setOpen(true);
    }

    return (
        <Stack
            className="relative w-full min-w-0 items-stretch gap-2! text-ink"
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) close();
            }}
            onKeyDown={(event) => {
                if (open && event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    input.current?.focus();
                    close();
                }
            }}
        >
            <Row className="w-full items-center gap-2!">
                <Span id={uid + "-label"} className="mr-auto text-sm font-bold">
                    Provider
                </Span>
                {groups.length > 1 && (
                    <Row
                        className="gap-1! rounded-default bg-sunken p-1"
                        role="tablist"
                        aria-label="Provider type"
                        onKeyDown={(event) => {
                            if (
                                ![
                                    "ArrowLeft",
                                    "ArrowRight",
                                    "Home",
                                    "End",
                                ].includes(event.key)
                            )
                                return;
                            event.preventDefault();
                            const next =
                                event.key === "Home"
                                    ? 0
                                    : event.key === "End"
                                      ? 1
                                      : Number(active === groups[0]);
                            switchTab(groups[next]);
                            event.currentTarget
                                .querySelectorAll("button")
                                [next]?.focus();
                        }}
                    >
                        {groups.map((group) => (
                            <ProviderPickerTab
                                key={group.title}
                                title={group.title}
                                active={active === group}
                                controls={uid}
                                onSelect={() => switchTab(group)}
                            />
                        ))}
                    </Row>
                )}
                <Button
                    type="button"
                    disabled={reset.disabled}
                    title={reset.status ?? reset.title}
                    aria-label={reset.status ?? reset.title}
                    variant="ghost"
                    color="text"
                    size="smaller"
                    className="ml-auto shrink-0 px-1! text-ink-secondary hover:text-ink"
                    onClick={() => {
                        close();
                        reset.onClick();
                    }}
                >
                    {reset.status ?? "Reset"}
                </Button>
            </Row>
            <Stack
                id={uid}
                componentRef={field as RefObject<HTMLDivElement>}
                className="relative w-full items-stretch gap-0!"
            >
                <Input
                    id={id}
                    componentRef={input}
                    role="combobox"
                    type="search"
                    autoComplete="off"
                    aria-labelledby={uid + "-label"}
                    aria-autocomplete="list"
                    prefix={
                        open ? (
                            <Search
                                size={18}
                                className="shrink-0 text-ink-secondary"
                                aria-hidden
                            />
                        ) : (
                            <ProviderIcon kind={current?.kind} />
                        )
                    }
                    suffix={
                        <Button
                            type="button"
                            title="Toggle providers"
                            tabIndex={-1}
                            variant="ghost"
                            color="text"
                            className="p-1!"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                                if (open) close();
                                else {
                                    input.current?.focus();
                                    setOpen(true);
                                }
                            }}
                        >
                            <ChevronDown
                                size={16}
                                aria-hidden
                                className={twMerge(open && "rotate-180")}
                            />
                        </Button>
                    }
                    wrapperProps={{ className: "min-h-11 bg-paper" }}
                    aria-expanded={open}
                    aria-controls={uid + "-list"}
                    aria-activedescendant={
                        open && highlighted ? uid + "-item-" + index : undefined
                    }
                    className="min-w-0 truncate text-sm text-ink placeholder:text-ink-secondary"
                    placeholder={
                        open ? "Search providers" : "Unavailable provider"
                    }
                    value={open ? query : (current?.title ?? "")}
                    onFocus={() => setOpen(true)}
                    onClick={() => setOpen(true)}
                    onChange={(event) => {
                        setOpen(true);
                        setQuery(event.target.value);
                        setIndex(0);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === "Enter") {
                            event.preventDefault();
                            if (open && highlighted) choose(highlighted);
                            else setOpen(true);
                        } else if (
                            event.key === "ArrowDown" ||
                            event.key === "ArrowUp"
                        ) {
                            event.preventDefault();
                            setOpen(true);
                            if (visible.length)
                                setIndex(
                                    open
                                        ? (index +
                                              (event.key === "ArrowDown"
                                                  ? 1
                                                  : -1) +
                                              visible.length) %
                                              visible.length
                                        : 0,
                                );
                        }
                    }}
                />
                {open &&
                    createPortal(
                        <Stack
                            id={uid + "-list"}
                            componentRef={list as RefObject<HTMLDivElement>}
                            role="listbox"
                            aria-label="Providers"
                            onMouseDown={(event) => event.preventDefault()}
                            className="invisible fixed left-0 top-0 z-[1000] max-h-60 items-stretch gap-0! overflow-y-auto rounded-default border border-hairline bg-paper p-1 shadow-lg"
                        >
                            {visible.map((option, i) => (
                                <ProviderPickerOption
                                    key={option.value}
                                    id={uid + "-item-" + i}
                                    title={option.title}
                                    kind={option.kind}
                                    selected={option.value === value}
                                    highlighted={i === index}
                                    onChoose={() => choose(option)}
                                />
                            ))}
                            {!visible.length && (
                                <P
                                    noMargin
                                    role="status"
                                    className="px-3 py-2 text-sm text-ink-secondary"
                                >
                                    No matching providers
                                </P>
                            )}
                        </Stack>,
                        document.body,
                    )}
            </Stack>
        </Stack>
    );
}
