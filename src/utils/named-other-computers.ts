type NamedComputer = { id?: number | string | null; name?: string | null };

type Params = {
    computers: NamedComputer[];
    computer_id?: number | string | null;
    text: string;
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * The computers, other than the one a run is queued on, that its title or
 * brief names (by name, or as `computer 3`). A bot that wrote "check Tben
 * Debian" and left `computer_id` out got the default computer, ran the check
 * there and reported it as Tben Debian's.
 */
export default function namedOtherComputers({ computers, computer_id, text }: Params): NamedComputer[] {
    const target = Number(computer_id);

    return computers.filter((computer) => {
        if (!computer.id || Number(computer.id) === target) return false;

        const name = (computer.name || "").trim();
        const byName = name.length >= 3 && new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRegExp(name)}($|[^\\p{L}\\p{N}])`, "iu").test(text);
        const byId = new RegExp(`\\bcomputer\\s*#?${Number(computer.id)}\\b`, "i").test(text);

        return byName || byId;
    });
}
