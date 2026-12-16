// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import i18n from "./i18n";
import { STORAGE_KEY } from "./i18n/languages";

beforeEach(async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true }));
  await i18n.changeLanguage("en");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("shows the English home screen by default", async () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Kagaz" })).toBeTruthy();
    expect(screen.getByText(/Find the government schemes/)).toBeTruthy();
    expect(await screen.findByText("Service connected")).toBeTruthy();
    expect(document.documentElement.lang).toBe("en");
  });

  it("switches to Kannada, updates the page language and remembers the choice", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "ಕನ್ನಡ" }));

    expect(await screen.findByRole("heading", { name: "ಕಾಗಜ್" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "ಪ್ರಾರಂಭಿಸಿ" })).toBeTruthy();
    expect(document.documentElement.lang).toBe("kn");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("kn");
    expect(await screen.findByText("ಸೇವೆ ಸಂಪರ್ಕಗೊಂಡಿದೆ")).toBeTruthy();
  });

  it("switches to Hindi", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "हिन्दी" }));
    expect(await screen.findByRole("heading", { name: "कागज़" })).toBeTruthy();
    expect(document.documentElement.lang).toBe("hi");
  });

  it("marks only the active language as pressed", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "हिन्दी" }));
    await screen.findByRole("heading", { name: "कागज़" });
    const pressed = screen
      .getAllByRole("button")
      .filter((b) => b.getAttribute("aria-pressed") === "true")
      .map((b) => b.textContent);
    expect(pressed).toEqual(["हिन्दी"]);
  });

  it("reports when the service cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    render(<App />);
    expect(await screen.findByText("Service not reachable")).toBeTruthy();
  });

  it("reports a failing health check as not reachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    render(<App />);
    expect(await screen.findByText("Service not reachable")).toBeTruthy();
  });
});
