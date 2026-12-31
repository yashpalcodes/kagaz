// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import i18n from "../i18n";
import type { SavedSession } from "../storage/session";
import { createMemoryStore } from "../storage/store";
import { installFakeApi, type FakeApi } from "../testing/fakeApi";
import { click, heading, openPlan } from "../testing/ui";

let api: FakeApi;

beforeEach(async () => {
  api = installFakeApi();
  window.location.hash = "";
  await i18n.changeLanguage("en");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
  window.location.hash = "";
});

const session = (over: Partial<SavedSession> = {}): SavedSession => ({
  version: 1,
  stateCode: "KA",
  answers: {},
  skipped: [],
  history: [],
  owned: [],
  collected: [],
  includePossible: false,
  view: "plan",
  ...over,
});

const collected = (name: string) =>
  screen.getByRole("checkbox", { name: `I have collected this: ${name}` }) as HTMLInputElement;

describe("saving and resuming", () => {
  it("saves nothing before a state is chosen", async () => {
    const store = createMemoryStore();
    render(<App store={store} />);
    click("Start");
    await heading("Which state do you live in?");
    expect(await store.get("session")).toBeUndefined();
  });

  it("saves progress on the device and continues it later on the same screen", async () => {
    const store = createMemoryStore();
    await openPlan(store);
    fireEvent.click(collected("Aadhaar card"));

    await waitFor(async () => {
      expect(await store.get("session")).toMatchObject({
        stateCode: "KA",
        collected: ["aadhaar"],
        view: "plan",
      });
    });

    cleanup();
    render(<App store={store} />);
    expect(await screen.findByText("You have a saved check on this phone.")).toBeTruthy();
    click("Continue where I left off");

    await heading("Documents to collect");
    expect(await screen.findByText("1 of 2 collected")).toBeTruthy();
    expect(collected("Aadhaar card").checked).toBe(true);
  });

  it("restores documents marked as held before, and asks the service for a plan without them", async () => {
    const store = createMemoryStore({ session: session({ owned: ["aadhaar"] }) });
    render(<App store={store} />);
    fireEvent.click(await screen.findByRole("button", { name: "Continue where I left off" }));

    await heading("Documents you already have");
    expect(api.planRequests().at(-1)?.owned).toEqual(["aadhaar"]);
  });

  it("starts a new check without the saved one when asked", async () => {
    const store = createMemoryStore({ session: session() });
    render(<App store={store} />);
    await screen.findByRole("button", { name: "Continue where I left off" });
    click("Start a new check");
    await heading("Which state do you live in?");
  });

  it("ignores a corrupted saved session", async () => {
    const store = createMemoryStore({ session: { version: 99, junk: true } });
    render(<App store={store} />);
    expect(await screen.findByRole("button", { name: "Start" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Continue where I left off" })).toBeNull();
  });

  it("drops saved answers and documents that the service does not know", async () => {
    const store = createMemoryStore({
      session: session({
        answers: { age: 66, ghost: 1 },
        history: ["age", "ghost"],
        owned: ["passport"],
      }),
    });
    render(<App store={store} />);
    fireEvent.click(await screen.findByRole("button", { name: "Continue where I left off" }));
    await heading("Documents to collect");
    await screen.findByText("2 documents to collect");

    expect(api.eligibilityRequests().at(-1)?.profile).toEqual({ age: 66 });
    expect(api.planRequests().at(-1)?.owned).toEqual([]);
  });

  it("goes back to the home screen with the saved data kept", async () => {
    const store = createMemoryStore();
    await openPlan(store);
    click("Home");
    await screen.findByRole("button", { name: "Continue where I left off" });
    expect(await store.get("session")).toBeDefined();
  });
});

describe("deleting saved data", () => {
  it("asks first, and only deletes after confirmation", async () => {
    const store = createMemoryStore({ session: session() });
    render(<App store={store} />);
    await screen.findByRole("button", { name: "Continue where I left off" });

    click("Delete my saved data");
    expect(screen.getByText("Delete everything saved on this phone?")).toBeTruthy();
    click("Cancel");
    expect(await store.get("session")).toBeDefined();

    click("Delete my saved data");
    click("Yes, delete");
    expect(await screen.findByRole("button", { name: "Start" })).toBeTruthy();
    expect(await store.get("session")).toBeUndefined();
  });

  it("deletes from inside the check and returns home", async () => {
    const store = createMemoryStore();
    await openPlan(store);
    expect(screen.getByText(/saved only on this phone/)).toBeTruthy();

    click("Delete my saved data");
    click("Yes, delete");
    expect(await screen.findByRole("button", { name: "Start" })).toBeTruthy();
    expect(await store.get("session")).toBeUndefined();
  });

  it("shows no saving notice when the browser cannot keep data", async () => {
    await openPlan();
    expect(screen.queryByText(/saved only on this phone/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete my saved data" })).toBeNull();
  });
});

describe("sharing the list", () => {
  it("builds a link with only the state, the documents in order and the language", async () => {
    const store = createMemoryStore({
      session: session({ answers: { age: 66 }, history: ["age"] }),
    });
    render(<App store={store} />);
    fireEvent.click(await screen.findByRole("button", { name: "Continue where I left off" }));
    await heading("Documents to collect");

    const url = (
      (await screen.findByRole("textbox", { name: "Link to share" })) as HTMLInputElement
    ).value;
    expect(url.endsWith("#share=1&state=KA&docs=aadhaar.1,ration_card.2&lang=en")).toBe(true);
    // Nothing the person answered, and nothing about the schemes, is in the link.
    expect(url).not.toContain("66");
    expect(url).not.toContain("age=");
    expect(url).not.toContain("central.");
  });

  it("uses the phone's share sheet when there is one", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    await openPlan();

    click("Share");
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    const data = share.mock.calls[0][0] as { title: string; text: string; url: string };
    expect(data.title).toBe("Kagaz");
    expect(data.text).toBe("Documents to collect, in order");
    expect(data.url).toContain("#share=1&state=KA&docs=aadhaar.1,ration_card.2");
  });

  it("copies the link otherwise, and says when copying did not work", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await openPlan();
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();

    click("Copy link");
    expect((await screen.findByText("Link copied")).textContent).toBe("Link copied");
    expect(writeText.mock.calls[0][0]).toContain("#share=1&state=KA");

    writeText.mockRejectedValueOnce(new Error("denied"));
    click("Copy link");
    expect(await screen.findByText("Could not copy. Select the link and copy it.")).toBeTruthy();
  });
});

describe("opening a shared link", () => {
  const link = "#share=1&state=KA&docs=aadhaar.1,ration_card.2";

  it("shows the documents in order with no scheme names, and keeps the ticks on this device", async () => {
    window.location.hash = link + "&lang=en";
    const store = createMemoryStore();
    render(<App store={store} />);

    await heading("Documents to collect");
    await heading("Aadhaar card");
    expect(document.body.textContent).toContain("State: Karnataka");
    expect(screen.getByRole("heading", { name: "Group 1: Start these now" })).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Group 2: Then, when the earlier ones are ready" }),
    ).toBeTruthy();
    expect(document.body.textContent).not.toContain("Needed for");
    expect(document.body.textContent).not.toContain("Old Age Pension");
    expect(screen.queryByRole("button", { name: /I already had this before/ })).toBeNull();

    fireEvent.click(collected("Aadhaar card"));
    expect(screen.getByText("1 of 2 collected")).toBeTruthy();
    await waitFor(async () => {
      expect(await store.get("shared")).toEqual({
        key: "KA|aadhaar.1,ration_card.2",
        collected: ["aadhaar"],
      });
    });

    cleanup();
    render(<App store={store} />);
    await heading("Aadhaar card");
    await waitFor(() => expect(collected("Aadhaar card").checked).toBe(true));
  });

  it("opens in the sender's language", async () => {
    window.location.hash = link + "&lang=kn";
    render(<App store={createMemoryStore()} />);
    await heading("ಆಧಾರ್ ಕಾರ್ಡ್");
    expect(document.body.textContent).toContain("ರಾಜ್ಯ: ಕರ್ನಾಟಕ");
  });

  it("does not apply ticks saved for a different shared list", async () => {
    window.location.hash = link + "&lang=en";
    const store = createMemoryStore({
      shared: { key: "KA|bank_account.1", collected: ["aadhaar"] },
    });
    render(<App store={store} />);
    await heading("Aadhaar card");
    await screen.findByText("0 of 2 collected");
  });

  it.each([
    ["a link that is malformed", "#share=1&state=KA&docs=Bad-Id.1"],
    ["a link with only unknown documents", "#share=1&state=KA&docs=passport.1"],
  ])("says so for %s and offers to start a check", async (_name, hash) => {
    window.location.hash = hash;
    render(<App store={createMemoryStore()} />);
    expect((await screen.findByRole("alert")).textContent).toBe("This link is not valid.");

    click("Check what I qualify for");
    expect(await screen.findByRole("button", { name: "Start" })).toBeTruthy();
    expect(window.location.hash).toBe("");
  });

  it("shows an error with a retry when the list cannot be loaded", async () => {
    window.location.hash = link;
    api.fetch.mockImplementation(async () => {
      throw new Error("offline");
    });
    render(<App store={createMemoryStore()} />);
    expect((await screen.findByRole("alert")).textContent).toContain("Could not reach the service");
  });
});
