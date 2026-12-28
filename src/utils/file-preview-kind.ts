/**
 * How the file preview shows a file.
 */
export type FilePreviewKind =
    | "markdown"
    | "csv"
    | "tsv"
    | "image"
    | "pdf"
    | "html"
    | "audio"
    | "video"
    | "model"
    | "text"
    | "none";

type Params = {
    name?: string | null;
    /**
     * The `media` type (`image`, `video`, `document`, `audio`), when known.
     */
    media_type?: string | null;
};

/**
 * Extensions by the way they show. The 3D ones match `ModelFormats`, written
 * out here (a test keeps them alike) since this ships with every page.
 */
const KindExtensions: Partial<Record<FilePreviewKind, string[]>> = {
    markdown: ["md", "markdown", "mdx"],
    csv: ["csv"],
    tsv: ["tsv", "tab"],
    image: ["png", "jpg", "jpeg", "gif", "webp", "avif", "bmp", "ico", "svg"],
    pdf: ["pdf"],
    html: ["html", "htm"],
    audio: ["mp3", "wav", "ogg", "oga", "m4a", "flac", "aac", "opus"],
    video: ["mp4", "webm", "mov", "m4v", "ogv"],
    model: ["glb", "gltf", "stl", "obj", "ply", "3mf", "fbx"],
};

/**
 * Text read as it is (shown as code, never run: XML sources too).
 */
const TextExtensions = [
    "txt",
    "text",
    "log",
    "out",
    "json",
    "jsonl",
    "ndjson",
    "yaml",
    "yml",
    "toml",
    "ini",
    "cfg",
    "conf",
    "env",
    "xml",
    "css",
    "scss",
    "js",
    "mjs",
    "cjs",
    "ts",
    "tsx",
    "jsx",
    "py",
    "rb",
    "php",
    "go",
    "rs",
    "java",
    "kt",
    "swift",
    "c",
    "h",
    "cpp",
    "hpp",
    "cs",
    "sh",
    "bash",
    "zsh",
    "sql",
    "diff",
    "patch",
    "rst",
    "tex",
    "ics",
    "vtt",
    "srt",
];

/**
 * Files often named without an extension that hold text.
 */
const TextNames = ["readme", "license", "makefile", "dockerfile", "changelog", "notes"];

/**
 * What the file preview does with a file, from its name first (a bot's
 * `report.md` is a document to `media`) and its media type after.
 */
export default function filePreviewKind({ name, media_type }: Params): FilePreviewKind {
    const base = (name || "").trim().toLowerCase().split("/").pop() || "";
    const dot = base.lastIndexOf(".");
    const extension = dot > 0 ? base.slice(dot + 1) : "";

    for (const [kind, extensions] of Object.entries(KindExtensions)) {
        if (extensions.includes(extension)) return kind as FilePreviewKind;
    }

    if (extension && TextExtensions.includes(extension)) return "text";
    if (!extension && TextNames.includes(base)) return "text";

    if (media_type == "image") return "image";
    if (media_type == "audio") return "audio";
    if (media_type == "video") return "video";

    /**
     * A bot's text saved without an extension (`dotfiles/bashrc`); binaries
     * almost always have one. Nothing binary reaches the code view: the
     * text read refuses bytes holding a NUL.
     */
    if (!extension && media_type == "document") return "text";

    return "none";
}
