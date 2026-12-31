import { fireEvent, render, screen } from "@testing-library/react";
import App from "../App";
import type { KeyValueStore } from "../storage/store";

export const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
export const heading = (name: string) => screen.findByRole("heading", { name });

/** Renders the app and walks to the document plan. The fake API has no questions to answer. */
export async function openPlan(store?: KeyValueStore) {
  render(<App store={store} />);
  click("Start");
  await heading("Which state do you live in?");
  fireEvent.click(await screen.findByRole("button", { name: /Karnataka/ }));
  await heading("Check your answers");
  click("See my schemes");
  await heading("Your schemes");
  click("See documents to collect");
  await heading("Documents to collect");
}
