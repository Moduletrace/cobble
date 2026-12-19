import { expect, test } from "bun:test";
import { attachmentBody, readAttachment } from "./read-attachment";

test("multipart retains task fields and the entire binary file at the limit", async () => {
    const form = new FormData();
    form.append("file", new File([new Uint8Array([0, 255, 1])], "report.bin"));
    form.append("task_id", "23");
    form.append("kind", "deliverable");
    const req = new Request("http://localhost/", { method: "POST", body: form });
    const data = await attachmentBody({ req, body: {} });
    expect(data).toMatchObject({ task_id: 23, kind: "deliverable", name: "report.bin" });

    const { bytes } = await readAttachment({ data, limit: 3 });
    expect([...new Uint8Array(bytes)]).toEqual([0, 255, 1]);
    await expect(readAttachment({ data, limit: 2 })).rejects.toThrow("too big");
});

test("older chat uploads enforce the same limit on decoded bytes", async () => {
    const data = { data_url: "data:text/plain;base64,YWJj", name: "notes.txt" };
    const { bytes } = await readAttachment({ data, limit: 3 });
    expect(new TextDecoder().decode(bytes)).toBe("abc");
    await expect(readAttachment({ data, limit: 2 })).rejects.toThrow("too big");
});
