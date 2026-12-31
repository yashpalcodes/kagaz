import { describe, expect, it } from "vitest";
import { buildShareUrl, MAX_SHARED_DOCS, parseShareHash, shareKey, type SharedPlan } from "./link";
import { parseSharedProgress } from "./progress";

const plan: SharedPlan = {
  state: "KA",
  docs: [
    { type: "aadhaar", wave: 1 },
    { type: "ration_card", wave: 2 },
  ],
  lang: "kn",
};

const hashOf = (url: string) => new URL(url).hash;

describe("buildShareUrl", () => {
  it("puts the state, the documents with their groups and the language in the fragment", () => {
    expect(buildShareUrl("https://kagaz.example/", plan)).toBe(
      "https://kagaz.example/#share=1&state=KA&docs=aadhaar.1,ration_card.2&lang=kn",
    );
  });

  it("leaves out the language when there is none", () => {
    expect(buildShareUrl("https://kagaz.example/", { ...plan, lang: null })).toBe(
      "https://kagaz.example/#share=1&state=KA&docs=aadhaar.1,ration_card.2",
    );
  });

  it("contains nothing but those parts", () => {
    const url = buildShareUrl("https://kagaz.example/", plan);
    expect(
      url
        .split("#")[1]
        .split("&")
        .map((p) => p.split("=")[0]),
    ).toEqual(["share", "state", "docs", "lang"]);
  });
});

describe("parseShareHash", () => {
  it("reads back what was built", () => {
    expect(parseShareHash(hashOf(buildShareUrl("https://kagaz.example/", plan)))).toEqual(plan);
    expect(
      parseShareHash(hashOf(buildShareUrl("https://kagaz.example/", { ...plan, lang: null }))),
    ).toEqual({
      ...plan,
      lang: null,
    });
  });

  it("ignores a language that is not supported, without rejecting the link", () => {
    expect(parseShareHash("#share=1&state=KA&docs=aadhaar.1&lang=fr")?.lang).toBeNull();
  });

  it("takes the first value of a repeated key", () => {
    expect(parseShareHash("#share=1&state=KA&state=RJ&docs=aadhaar.1")?.state).toBe("KA");
  });

  it.each([
    ["nothing", ""],
    ["another page fragment", "#settings"],
    ["a missing version", "#state=KA&docs=aadhaar.1"],
    ["another version", "#share=2&state=KA&docs=aadhaar.1"],
    ["a lower-case state", "#share=1&state=ka&docs=aadhaar.1"],
    ["a long state", "#share=1&state=KAR&docs=aadhaar.1"],
    ["no documents", "#share=1&state=KA&docs="],
    ["a missing documents key", "#share=1&state=KA"],
    ["a document id with a capital", "#share=1&state=KA&docs=Aadhaar.1"],
    ["a document without a group", "#share=1&state=KA&docs=aadhaar"],
    ["group zero", "#share=1&state=KA&docs=aadhaar.0"],
    ["a very high group", "#share=1&state=KA&docs=aadhaar.99"],
    ["a repeated document", "#share=1&state=KA&docs=aadhaar.1,aadhaar.2"],
    ["markup in a document", "#share=1&state=KA&docs=<script>.1"],
    [
      "too many documents",
      `#share=1&state=KA&docs=${Array.from({ length: MAX_SHARED_DOCS + 1 }, (_, i) => `d${i}.1`).join(",")}`,
    ],
  ])("rejects %s", (_name, hash) => {
    expect(parseShareHash(hash)).toBeNull();
  });
});

describe("shareKey", () => {
  it("is the same for the same documents and ignores the language", () => {
    expect(shareKey(plan)).toBe("KA|aadhaar.1,ration_card.2");
    expect(shareKey({ ...plan, lang: null })).toBe(shareKey(plan));
  });

  it("differs when the documents or their order change", () => {
    expect(shareKey({ ...plan, docs: [...plan.docs].reverse() })).not.toBe(shareKey(plan));
  });
});

describe("parseSharedProgress", () => {
  it("accepts saved ticks", () => {
    expect(parseSharedProgress({ key: "KA|a.1", collected: ["a"] })).toEqual({
      key: "KA|a.1",
      collected: ["a"],
    });
  });

  it.each([
    undefined,
    null,
    [],
    "x",
    { key: 1, collected: [] },
    { key: "k", collected: "a" },
    { key: "k", collected: [1] },
  ])("treats %j as nothing saved", (raw) => {
    expect(parseSharedProgress(raw)).toBeNull();
  });
});
