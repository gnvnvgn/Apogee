import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getEntry } from "@/lib/content/entries";
import { ExplainerProvider } from "./explainer";
import { LiveTerm } from "./live-term";
import { Term } from "./term";

beforeEach(() => {
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  vi.stubGlobal("fetch", async (url: string) => {
    const entry = getEntry(url.split("/").at(-1) ?? "");
    return entry ? Response.json(entry) : new Response(null, { status: 404 });
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const show = (children: React.ReactNode) =>
  render(<ExplainerProvider>{children}</ExplainerProvider>);
const title = (name: string) => screen.findByRole("heading", { level: 2, name });

test("a term opens its explanation with sources and focus on the heading", async () => {
  show(<Term id="orbit">orbit</Term>);
  fireEvent.click(screen.getByRole("link", { name: "orbit" }));
  const heading = await title("Orbit");
  expect(document.activeElement).toBe(heading);
  expect(screen.getByRole("heading", { name: "Sources" })).toBeTruthy();
});

test("a term inside the panel opens there, and Back returns", async () => {
  show(<Term id="apogee">highest point</Term>);
  fireEvent.click(screen.getByRole("link", { name: "highest point" }));
  await title("Apogee");
  fireEvent.click(screen.getByRole("link", { name: "geostationary orbit" }));
  await title("Geostationary orbit");
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  await title("Apogee");
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
});

test("Close shuts the panel", async () => {
  show(<Term id="orbit">orbit</Term>);
  fireEvent.click(screen.getByRole("link", { name: "orbit" }));
  await title("Orbit");
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(document.querySelector("dialog")?.open).toBe(false));
});

test("a live name without an entry says so and offers the general one", async () => {
  show(<LiveTerm kind="rocket" id={-1} name="Test Rocket" />);
  fireEvent.click(screen.getByRole("link", { name: "Test Rocket" }));
  await title("Test Rocket");
  expect(screen.getByText(/have not written about Test Rocket yet/)).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "Read the general explanation" }));
  await title("Rocket");
});

test("a failed download is reported", async () => {
  show(<Term id="missing">missing</Term>);
  fireEvent.click(screen.getByRole("link", { name: "missing" }));
  expect(await screen.findByText(/could not load/i)).toBeTruthy();
});

test("Ctrl-click keeps the normal link behaviour", () => {
  show(<Term id="orbit">orbit</Term>);
  // fireEvent returns false when the default action was prevented.
  const kept = fireEvent.click(screen.getByRole("link", { name: "orbit" }), {
    ctrlKey: true,
  });
  expect(kept).toBe(true);
});
