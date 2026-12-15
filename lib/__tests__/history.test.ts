// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearGenerations,
  deleteGeneration,
  listGenerations,
  resetHistoryForTests,
  saveGeneration,
} from "../history";
import type { GenerationRecord } from "../types";

function makeRecord(index: number): GenerationRecord {
  return {
    id: `record-${index}`,
    createdAt: 1_700_000_000_000 + index * 1000,
    title: `Capture ${index}`,
    kind: index % 2 === 0 ? "create" : "edit",
    instruction: index % 2 === 0 ? null : `edit ${index}`,
    imageDataUrl: "data:image/jpeg;base64,AAAA",
    imageWidth: 800,
    imageHeight: 600,
    html: `<!DOCTYPE html><html><body><p>${index}</p></body></html>`,
    reactCode: `export default function GeneratedUI() { return <p>${index}</p>; }`,
    backend: "webgpu",
    model: "LFM2.5-VL-450M",
    durationMs: 1000 + index,
    tokens: 100 + index,
    truncated: false,
  };
}

describe("generation history (IndexedDB)", () => {
  beforeEach(async () => {
    await resetHistoryForTests();
    window.localStorage.clear();
    await clearGenerations();
  });

  it("saves, lists newest first and deletes records", async () => {
    await saveGeneration(makeRecord(1));
    await saveGeneration(makeRecord(2));

    const list = await listGenerations();
    expect(list.map((item) => item.id)).toEqual(["record-2", "record-1"]);

    const afterDelete = await deleteGeneration("record-2");
    expect(afterDelete.map((item) => item.id)).toEqual(["record-1"]);
  });

  it("updates an existing record with the same id instead of duplicating", async () => {
    await saveGeneration(makeRecord(1));
    await saveGeneration({ ...makeRecord(1), title: "Updated title" });
    const list = await listGenerations();
    expect(list).toHaveLength(1);
    expect(list[0].title).toBe("Updated title");
  });

  it("keeps only the newest 16 records", async () => {
    for (let index = 0; index < 20; index += 1) {
      await saveGeneration(makeRecord(index));
    }
    const list = await listGenerations();
    expect(list).toHaveLength(16);
    expect(list[0].id).toBe("record-19");
    expect(list[list.length - 1].id).toBe("record-4");
  });

  it("clears all records", async () => {
    await saveGeneration(makeRecord(1));
    await saveGeneration(makeRecord(2));
    await clearGenerations();
    expect(await listGenerations()).toEqual([]);
  });
});

describe("generation history (localStorage fallback)", () => {
  beforeEach(async () => {
    await resetHistoryForTests();
    window.localStorage.clear();
    await clearGenerations();
    vi.stubGlobal("indexedDB", undefined);
  });

  it("saves, lists and deletes through localStorage when IndexedDB is absent", async () => {
    await saveGeneration(makeRecord(1));
    await saveGeneration(makeRecord(2));
    expect(await listGenerations()).toHaveLength(2);
    expect(window.localStorage.getItem("s2c:history:v1")).toContain("record-2");

    const afterDelete = await deleteGeneration("record-1");
    expect(afterDelete.map((item) => item.id)).toEqual(["record-2"]);
    await clearGenerations();
    expect(await listGenerations()).toEqual([]);
    vi.unstubAllGlobals();
  });

  it("ignores corrupt localStorage data", async () => {
    window.localStorage.setItem("s2c:history:v1", "{not json");
    expect(await listGenerations()).toEqual([]);
    vi.unstubAllGlobals();
  });
});
