type Params = {
    /**
     * The type the file goes out with, e.g. `text/html; charset=utf-8`.
     */
    content_type?: string | null;
};

/**
 * Types a browser runs as a page or script when opened. Files of these
 * types come from users and bots (a report a bot wrote from a scraped
 * site), and they are served from the app's own origin, so opened as they
 * are they would run with the viewer's session.
 */
const ActiveContentTypes = [
    "text/html",
    "application/xhtml+xml",
    "image/svg+xml",
    "text/xml",
    "application/xml",
    "text/javascript",
    "application/javascript",
    "application/ecmascript",
    "text/ecmascript",
    "text/xsl",
];

/**
 * Whether a type is one a browser would run (`ActiveContentTypes`), any
 * `+xml` type included.
 */
export function isActiveContentType({ content_type }: Params) {
    const type = (content_type || "").split(";")[0]!.trim().toLowerCase();

    return ActiveContentTypes.includes(type) || type.endsWith("+xml");
}

/**
 * The policy an HTML file is served with: its scripts run (a bot's report
 * or teardown page is a document with charts and tabs), but never with the
 * app's origin (no `allow-same-origin`, so no cookies, storage or API), no
 * top navigation, popups or forms, and no network calls from its script
 * (`connect-src`, `form-action`), so nothing in it can send what it reads
 * anywhere.
 */
const HtmlPolicy = "sandbox allow-scripts; connect-src 'none'; form-action 'none'";

/**
 * The headers every user or bot file is served with: never sniffed into
 * another type, and an active one (HTML, SVG, XML, scripts) sandboxed, so
 * it still opens but gets an origin of its own instead of the app's. Only
 * HTML may run script (`HtmlPolicy`); SVG, XML and scripts run none. Other
 * types (images, PDFs, audio) are left alone, since a sandbox stops the
 * browser's PDF viewer.
 */
export default function servedFileHeaders({ content_type }: Params): Record<string, string> {
    const headers: Record<string, string> = { "X-Content-Type-Options": "nosniff" };

    if (isActiveContentType({ content_type })) {
        const type = (content_type || "").split(";")[0]!.trim().toLowerCase();

        headers["Content-Security-Policy"] = type === "text/html" ? HtmlPolicy : "sandbox";
    }

    return headers;
}
