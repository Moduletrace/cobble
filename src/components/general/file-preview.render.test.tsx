import { expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { AppData } from "@/src/data/app-data";
import FilePreviewBody from "./file-preview-body";
import FilePreviewDetails from "./file-preview-details";
import FilePreviewLink from "./file-preview-link";
import FilePreviewMarkdown from "./file-preview-markdown";
import FilePreviewSideArrow from "./file-preview-side-arrow";
import FilePreviewTable from "./file-preview-table";
import FilePreviewStepper from "./file-preview-stepper";
import FolderPreviewLink from "./folder-preview-link";

test("a markdown file renders as a document, raw HTML left out", () => {
    const html = renderToString(
        <FilePreviewMarkdown text={"# Report\n\nSome **bold** text.\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n<script>alert(1)</script>"} />,
    );

    expect(html).toContain("Report");
    expect(html).toContain("<h2");
    expect(html).toContain("font-bold");
    expect(html).toContain("<table");
    expect(html).not.toContain("<script");
});

test("a CSV renders as a table with its header row", () => {
    const html = renderToString(<FilePreviewTable text={'name,city\n"Smith, J",Lagos\n'} delimiter="," />);

    expect(html).toContain("<thead");
    expect(html).toContain("<th");
    expect(html).toContain("Smith, J");
    expect(html).toContain("1 row");
});

test("a long CSV says it was cut", () => {
    const rows = Array.from({ length: AppData.FilePreviewMaxTableRows + 5 }, (_, i) => `${i}`).join("\n");
    const html = renderToString(<FilePreviewTable text={`n\n${rows}`} delimiter="," />);

    expect(html).toContain(`Showing the first ${AppData.FilePreviewMaxTableRows} rows`);
});

test("media previews load from the file's URL, unknown files offer a download", () => {
    expect(renderToString(<FilePreviewBody kind="image" name="a.png" url="/media/1" />)).toContain('src="/media/1"');
    expect(renderToString(<FilePreviewBody kind="pdf" name="a.pdf" url="/media/2" />)).toContain("<iframe");
    expect(renderToString(<FilePreviewBody kind="html" name="a.html" url="/media/4" />)).toContain('sandbox="allow-scripts"');
    expect(renderToString(<FilePreviewBody kind="none" name="a.zip" url="/media/3" />)).toContain("can&#x27;t be previewed");
});

test("a file link stays a real link to the bytes until clicked", () => {
    const html = renderToString(
        <FilePreviewLink name="report.md" url="/media/9">
            report.md
        </FilePreviewLink>,
    );

    expect(html).toContain('href="/media/9"');
    expect(html).toContain("Preview report.md");
});

test("an image opens in the viewer, with its zoom and fit controls", () => {
    const html = renderToString(<FilePreviewBody kind="image" name="page.png" url="/media/5" />);

    expect(html).toContain('src="/media/5"');
    expect(html).toContain("Zoom in (+)");
    expect(html).toContain("Zoom out (-)");
    expect(html).toContain("Fit width");
    expect(html).toContain("Actual size");
});

test("a folder link stays a real link to the files browser until clicked", () => {
    const html = renderToString(
        <FolderPreviewLink spec={{ volume: "bots", owner_id: 3 }} path="reports" href="/admin/files?volume=bots&owner=3&path=reports" title="Open reports">
            reports
        </FolderPreviewLink>,
    );

    expect(html).toContain('href="/admin/files?volume=bots&amp;owner=3&amp;path=reports"');
    expect(html).toContain("Open reports");
});

test("a gallery's stepper says where the image stands and stops at the ends", () => {
    const first = renderToString(<FilePreviewStepper index={0} count={3} onPrevious={() => {}} onNext={() => {}} />);
    const last = renderToString(<FilePreviewStepper index={2} count={3} onPrevious={() => {}} onNext={() => {}} />);

    expect(first).toContain("1 of 3");
    expect(first).toContain("Previous image");
    expect(first).toContain("Next image");
    expect(last).toContain("3 of 3");
    expect((first.match(/disabled=""/g) || []).length).toBe(1);
    expect((last.match(/disabled=""/g) || []).length).toBe(1);
});

test("a gallery's side arrows sit at the middle left and right and stop at the ends", () => {
    const previous = renderToString(<FilePreviewSideArrow side="previous" disabled onClick={() => {}} />);
    const next = renderToString(<FilePreviewSideArrow side="next" onClick={() => {}} />);

    expect(previous).toContain("Previous image");
    expect(previous).toContain("left-3");
    expect(previous).toContain("top-1/2");
    expect(previous).toContain('disabled=""');
    expect(next).toContain("Next image");
    expect(next).toContain("right-3");
    expect(next).toContain("top-1/2");
    expect(next).not.toContain('disabled=""');
});

test("the preview names the file's full path beside its size", () => {
    const html = renderToString(<FilePreviewDetails size={2048} full_path="bots/3/reports/q3.md" />);

    expect(html).toContain("2.0 KB");
    expect(html).toContain("bots/3/reports/q3.md");
    expect(renderToString(<FilePreviewDetails full_path="media/1/a.pdf" />)).toContain("media/1/a.pdf");
    expect(renderToString(<FilePreviewDetails />)).toBe("");
});
