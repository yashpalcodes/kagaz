// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import i18n from "../i18n";

const FIELDS = [
  {
    id: "gender",
    type: "enum",
    label: "Gender",
    values: ["male", "female", "other"],
    question: { en: "What is your gender?", kn: "ನಿಮ್ಮ ಲಿಂಗ ಯಾವುದು?" },
    options: {
      male: { en: "Male", kn: "ಪುರುಷ" },
      female: { en: "Female", kn: "ಮಹಿಳೆ" },
      other: { en: "Other", kn: "ಇತರೆ" },
    },
  },
  {
    id: "is_pregnant_or_lactating",
    type: "boolean",
    label: "Pregnant or breastfeeding",
    question: { en: "Are you pregnant or breastfeeding?" },
  },
  {
    id: "age",
    type: "number",
    label: "Age",
    unit: "years",
    min: 0,
    max: 120,
    integer: true,
    question: { en: "How old are you?", kn: "ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು?" },
    hint: { en: "In completed years." },
  },
  {
    id: "has_bank_account",
    type: "boolean",
    label: "Has a bank account",
    question: { en: "Do you have a bank account?" },
  },
];

const STATES = [
  {
    code: "KA",
    name: "Karnataka",
    names: { kn: "ಕರ್ನಾಟಕ" },
    status: "partial",
    languages: ["kn", "en"],
    schemeCount: 12,
  },
];

/** Same contract as the real API: the fields that are still worth asking, most useful first. */
function queue(profile: Record<string, unknown>) {
  const order = ["gender"];
  if (profile.gender !== "male") order.push("is_pregnant_or_lactating");
  order.push("age", "has_bank_account");
  return order
    .filter((id) => profile[id] === undefined)
    .map((field) => ({ field, label: field, schemeIds: ["central.a"] }));
}

const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
let eligibilityFails = false;

beforeEach(async () => {
  eligibilityFails = false;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const path = String(url).replace(/^\/api/, "");
      if (path === "/health") return ok({ status: "ok" });
      if (path === "/states") return ok({ states: STATES });
      if (path === "/profile-fields") return ok({ fields: FIELDS });
      if (path === "/eligibility") {
        if (eligibilityFails) throw new Error("offline");
        const body = JSON.parse(String(init?.body)) as {
          state: string;
          profile: Record<string, unknown>;
        };
        return ok({
          state: body.state,
          eligible: [],
          possible: [{ id: "central.a", name: "A" }],
          notEligible: [],
          nextQuestions: queue(body.profile),
        });
      }
      return {
        ok: false,
        status: 404,
        json: async () => ({ error: { message: "No such route" } }),
      };
    }),
  );
  await i18n.changeLanguage("en");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const heading = (name: string) => screen.findByRole("heading", { name });

async function openFirstQuestion() {
  render(<App />);
  click("Start");
  await heading("Which state do you live in?");
  fireEvent.click(await screen.findByRole("button", { name: /Karnataka/ }));
  await heading("What is your gender?");
}

describe("intake wizard", () => {
  it("starts with the state, then asks adaptive questions and ends on a review", async () => {
    await openFirstQuestion();
    expect(screen.getByText("Question 1 of about 4")).toBeTruthy();

    click("Male");
    await heading("How old are you?");
    // The pregnancy question is not asked, so only three questions were needed.
    expect(screen.getByText("Question 2 of about 3")).toBeTruthy();

    fireEvent.change(screen.getByRole("textbox", { name: "How old are you?" }), {
      target: { value: "66" },
    });
    click("Next");
    await heading("Do you have a bank account?");
    click("Yes");

    await heading("Check your answers");
    expect(screen.getByText("Male")).toBeTruthy();
    expect(screen.getByText("66 years")).toBeTruthy();
    expect(screen.getByText("Yes")).toBeTruthy();
    expect(screen.getByText("Schemes you qualify for: 0. Schemes that may apply: 1.")).toBeTruthy();
  });

  it("asks the pregnancy question when the answer is not male", async () => {
    await openFirstQuestion();
    click("Female");
    await heading("Are you pregnant or breastfeeding?");
  });

  it("moves keyboard focus to each new question", async () => {
    await openFirstQuestion();
    const first = screen.getByRole("heading", { name: "What is your gender?" });
    expect(document.activeElement).toBe(first);

    click("Male");
    const second = await heading("How old are you?");
    expect(document.activeElement).toBe(second);
  });

  it("goes back to the previous question with its answer selected", async () => {
    await openFirstQuestion();
    click("Female");
    await heading("Are you pregnant or breastfeeding?");

    click("Back");
    await heading("What is your gender?");
    expect(screen.getByRole("button", { name: "Female" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getByRole("button", { name: "Male" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("returns to the state screen when going back from the first question", async () => {
    await openFirstQuestion();
    click("Back");
    await heading("Which state do you live in?");
  });

  it("lets a question be skipped and shows it as skipped on the review", async () => {
    await openFirstQuestion();
    click("Male");
    await heading("How old are you?");
    click("I don't know, skip");
    await heading("Do you have a bank account?");
    click("No");

    await heading("Check your answers");
    expect(screen.getByText("Skipped")).toBeTruthy();
    expect(screen.getByText("No")).toBeTruthy();
  });

  it("explains number mistakes without leaving the question", async () => {
    await openFirstQuestion();
    click("Male");
    await heading("How old are you?");
    const input = screen.getByRole("textbox", { name: "How old are you?" });

    click("Next");
    expect(screen.getByRole("alert").textContent).toBe("Please enter a number.");

    fireEvent.change(input, { target: { value: "abc" } });
    click("Next");
    expect(screen.getByRole("alert").textContent).toBe("Enter digits only.");

    fireEvent.change(input, { target: { value: "12.5" } });
    click("Next");
    expect(screen.getByRole("alert").textContent).toBe("Enter a whole number.");

    fireEvent.change(input, { target: { value: "200" } });
    click("Next");
    expect(screen.getByRole("alert").textContent).toBe("Must be at most 120.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByRole("heading", { name: "How old are you?" })).toBeTruthy();
  });

  it("changes an answer from the review and comes back to it", async () => {
    await openFirstQuestion();
    click("Male");
    await heading("How old are you?");
    fireEvent.change(screen.getByRole("textbox", { name: "How old are you?" }), {
      target: { value: "66" },
    });
    click("Next");
    await heading("Do you have a bank account?");
    click("Yes");
    await heading("Check your answers");

    click("Change: How old are you?");
    await heading("How old are you?");
    const input = screen.getByRole("textbox", { name: "How old are you?" }) as HTMLInputElement;
    expect(input.value).toBe("66");
    fireEvent.change(input, { target: { value: "70" } });
    click("Next");

    await heading("Check your answers");
    expect(screen.getByText("70 years")).toBeTruthy();
  });

  it("cancels a change from the review with Back", async () => {
    await openFirstQuestion();
    click("Male");
    await heading("How old are you?");
    click("I don't know, skip");
    await heading("Do you have a bank account?");
    click("Yes");
    await heading("Check your answers");

    click("Change: Do you have a bank account?");
    await heading("Do you have a bank account?");
    click("Back");
    await heading("Check your answers");
    expect(screen.getByText("Yes")).toBeTruthy();
  });

  it("shows questions and state names in the chosen language, falling back to English", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));
    click("ಪ್ರಾರಂಭಿಸಿ");
    expect(await screen.findByRole("button", { name: /ಕರ್ನಾಟಕ/ })).toBeTruthy();
    expect(screen.getByText("12 ಯೋಜನೆಗಳು")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /ಕರ್ನಾಟಕ/ }));
    await heading("ನಿಮ್ಮ ಲಿಂಗ ಯಾವುದು?");
    fireEvent.click(screen.getByRole("button", { name: "ಪುರುಷ" }));
    await heading("ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು?");
    expect(screen.getByText("ಪ್ರಶ್ನೆ 2 / ಸುಮಾರು 3")).toBeTruthy();

    // The bank account question has no Kannada text yet, so English is shown.
    fireEvent.change(screen.getByRole("textbox", { name: "ನಿಮ್ಮ ವಯಸ್ಸು ಎಷ್ಟು?" }), {
      target: { value: "30" },
    });
    fireEvent.click(screen.getByRole("button", { name: "ಮುಂದೆ" }));
    await heading("Do you have a bank account?");
  });

  it("shows an error with a retry when the service fails, then continues", async () => {
    render(<App />);
    click("Start");
    await heading("Which state do you live in?");
    eligibilityFails = true;
    fireEvent.click(await screen.findByRole("button", { name: /Karnataka/ }));

    expect((await screen.findByRole("alert")).textContent).toContain("Could not reach the service");

    eligibilityFails = false;
    click("Try again");
    await heading("What is your gender?");
  });

  it("returns home from Start over", async () => {
    await openFirstQuestion();
    click("Start over");
    expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();
  });
});
