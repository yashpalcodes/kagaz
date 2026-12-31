// @vitest-environment jsdom
import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../i18n";
import { installFakeApi, type FakeApi } from "../testing/fakeApi";
import { click, heading, openPlan } from "../testing/ui";

let api: FakeApi;

beforeEach(async () => {
  api = installFakeApi();
  await i18n.changeLanguage("en");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const collected = (name: string) =>
  screen.getByRole("checkbox", { name: `I have collected this: ${name}` });

describe("action plan", () => {
  it("shows the documents in groups with what each is for, who issues it and what to get first", async () => {
    await openPlan();

    await heading("Group 1: Start these now");
    await heading("Group 2: Then, when the earlier ones are ready");
    expect(screen.getByRole("heading", { name: "Aadhaar card" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Ration card" })).toBeTruthy();
    expect(screen.getByText("12-digit identity number")).toBeTruthy();

    const text = document.body.textContent ?? "";
    expect(text).toContain("Needed for: Old Age Pension");
    expect(text).toContain("Issued by: UIDAI");
    expect(text).toContain("Issued by: Food Department");
    expect(text).toContain("Get these first: Aadhaar card");
    expect(screen.getByText("Valid for 12 months")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Where to apply" }).getAttribute("href")).toBe(
      "https://ration.example/apply",
    );

    // Only the ration card has details that are not verified yet.
    expect(screen.getAllByText("Details not yet verified. Confirm at the office.")).toHaveLength(1);
    expect(screen.getByText("2 documents to collect")).toBeTruthy();
  });

  it("moves keyboard focus to the plan heading", async () => {
    await openPlan();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Documents to collect" }),
    );
  });

  it("tracks collected documents and tells when the next one can start, without rebuilding the plan", async () => {
    await openPlan();
    const requestsBefore = api.planRequests().length;
    expect(screen.getByText("0 of 2 collected")).toBeTruthy();
    expect(document.body.textContent).toContain("Get these first: Aadhaar card");

    fireEvent.click(collected("Aadhaar card"));
    expect(screen.getByText("1 of 2 collected")).toBeTruthy();
    expect(screen.getByText("Collected")).toBeTruthy();
    expect(screen.getByText("You have what you need. You can start this now.")).toBeTruthy();
    expect(document.body.textContent).not.toContain("Get these first");

    fireEvent.click(collected("Ration card"));
    expect(screen.getByText("2 of 2 collected")).toBeTruthy();
    expect(
      screen.getByText("All documents collected. You can now apply for the schemes."),
    ).toBeTruthy();

    fireEvent.click(collected("Ration card"));
    expect(screen.getByText("1 of 2 collected")).toBeTruthy();
    expect(
      screen.queryByText("All documents collected. You can now apply for the schemes."),
    ).toBeNull();

    expect(api.planRequests().length).toBe(requestsBefore);
  });

  it("rebuilds the plan when a document was already held, and when that is undone", async () => {
    await openPlan();
    await heading("Group 2: Then, when the earlier ones are ready");

    click("I already had this before: Aadhaar card");
    await heading("Documents you already have");

    // Without the Aadhaar card, the ration card no longer waits for anything.
    await screen.findByText("1 document to collect");
    expect(
      screen.queryByRole("heading", { name: "Group 2: Then, when the earlier ones are ready" }),
    ).toBeNull();
    expect(document.body.textContent).not.toContain("Get these first");
    expect(api.planRequests().at(-1)?.owned).toEqual(["aadhaar"]);

    click("I do not have this: Aadhaar card");
    await heading("Group 2: Then, when the earlier ones are ready");
    expect(screen.queryByRole("heading", { name: "Documents you already have" })).toBeNull();
    expect(api.planRequests().at(-1)?.owned).toEqual([]);
  });

  it("forgets a collected tick when the document is marked as held before", async () => {
    await openPlan();
    fireEvent.click(collected("Aadhaar card"));
    click("I already had this before: Ration card");
    await screen.findByText("1 document to collect");

    click("I do not have this: Ration card");
    await heading("Ration card");
    expect(screen.getByText("1 of 2 collected")).toBeTruthy();
    expect((collected("Aadhaar card") as HTMLInputElement).checked).toBe(true);
    expect((collected("Ration card") as HTMLInputElement).checked).toBe(false);
  });

  it("can include the schemes that may apply", async () => {
    await openPlan();
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Also include documents for the schemes that may apply (1)",
      }),
    );

    await heading("Bank account passbook");
    expect(api.planRequests().at(-1)?.includePossible).toBe(true);
    expect(document.body.textContent).toContain("Needed for: Bank Account Scheme");
  });

  it("warns when two planned schemes cannot be combined", async () => {
    api.controls.withConflict = true;
    await openPlan();
    expect((await screen.findAllByRole("alert"))[0].textContent).toBe(
      "Bank Account Scheme and Old Age Pension cannot be combined. Choose one.",
    );
  });

  it("says so when no document is needed", async () => {
    api.controls.emptyPlan = true;
    await openPlan();
    expect(
      await screen.findByText("You do not need to collect any document for the schemes above."),
    ).toBeTruthy();
    expect(screen.queryByText(/collected$/)).toBeNull();
  });

  it("shows document names, descriptions and issuers in the chosen language", async () => {
    await openPlan();
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));

    await heading("ಸಂಗ್ರಹಿಸಬೇಕಾದ ದಾಖಲೆಗಳು");
    expect(screen.getByRole("heading", { name: "ಆಧಾರ್ ಕಾರ್ಡ್" })).toBeTruthy();
    expect(screen.getByText("12 ಅಂಕಿಯ ಗುರುತಿನ ಸಂಖ್ಯೆ")).toBeTruthy();
    expect(document.body.textContent).toContain("ನೀಡುವವರು: ಯುಐಡಿಎಐ");
    expect(screen.getByRole("heading", { name: "ಗುಂಪು 1: ಇವುಗಳನ್ನು ಈಗಲೇ ಪ್ರಾರಂಭಿಸಿ" })).toBeTruthy();
    expect(screen.getByText("2 ರಲ್ಲಿ 0 ಸಂಗ್ರಹಿಸಲಾಗಿದೆ")).toBeTruthy();
    // The ration card has no Kannada text yet, so English is shown.
    expect(screen.getByRole("heading", { name: "Ration card" })).toBeTruthy();
    expect(document.body.textContent).toContain("ಮೊದಲು ಇವುಗಳನ್ನು ಪಡೆಯಿರಿ: ಆಧಾರ್ ಕಾರ್ಡ್");
  });

  it("goes back to the results", async () => {
    await openPlan();
    click("Back to results");
    await heading("Your schemes");
  });

  it("shows an error with a retry when the plan cannot be loaded, then continues", async () => {
    api.controls.planFails = true;
    await openPlan();
    expect((await screen.findByRole("alert")).textContent).toContain("Could not reach the service");

    api.controls.planFails = false;
    click("Try again");
    await heading("Group 1: Start these now");
  });
});
