// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { createIndexedDbStore, createMemoryStore, createNoopStore } from "./store";

beforeEach(async () => {
  await createIndexedDbStore().clear();
});

describe("IndexedDB store", () => {
  it("saves, reads and deletes values", async () => {
    const store = createIndexedDbStore();
    expect(store.persistent).toBe(true);

    await store.set("a", { n: 1, list: ["x"], flag: true });
    expect(await store.get("a")).toEqual({ n: 1, list: ["x"], flag: true });

    await store.delete("a");
    expect(await store.get("a")).toBeUndefined();
  });

  it("reports a missing key as undefined", async () => {
    expect(await createIndexedDbStore().get("nothing")).toBeUndefined();
  });

  it("keeps values for a later store instance, like a page reload", async () => {
    await createIndexedDbStore().set("k", "kept");
    expect(await createIndexedDbStore().get("k")).toBe("kept");
  });

  it("clears every value", async () => {
    const store = createIndexedDbStore();
    await store.set("a", 1);
    await store.set("b", 2);
    await store.clear();
    expect(await store.get("a")).toBeUndefined();
    expect(await store.get("b")).toBeUndefined();
  });

  it("replaces a value that is saved again", async () => {
    const store = createIndexedDbStore();
    await store.set("a", 1);
    await store.set("a", 2);
    expect(await store.get("a")).toBe(2);
  });

  it("saves nothing, without failing, when the browser has no IndexedDB", async () => {
    const store = createIndexedDbStore(null);
    expect(store.persistent).toBe(false);
    await store.set("a", 1);
    expect(await store.get("a")).toBeUndefined();
    await store.delete("a");
    await store.clear();
  });

  it("survives a browser that refuses to open the database", async () => {
    const refusing = {
      open: () => {
        throw new Error("denied");
      },
    } as unknown as IDBFactory;
    const store = createIndexedDbStore(refusing);

    await store.set("a", 1);
    expect(await store.get("a")).toBeUndefined();
    expect(store.persistent).toBe(false);
  });
});

describe("memory store", () => {
  it("copies values like IndexedDB does", async () => {
    const store = createMemoryStore();
    const value = { list: ["a"] };
    await store.set("k", value);
    value.list.push("changed");
    expect(await store.get("k")).toEqual({ list: ["a"] });
  });

  it("supports an initial value, delete and clear", async () => {
    const store = createMemoryStore({ a: 1, b: 2 });
    expect(await store.get("a")).toBe(1);
    await store.delete("a");
    expect(await store.get("a")).toBeUndefined();
    await store.clear();
    expect(await store.get("b")).toBeUndefined();
  });
});

describe("no-op store", () => {
  it("is not persistent and keeps nothing", async () => {
    const store = createNoopStore();
    await store.set("a", 1);
    expect(store.persistent).toBe(false);
    expect(await store.get("a")).toBeUndefined();
  });
});
