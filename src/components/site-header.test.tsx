import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { existsSync } from "node:fs";
import { navigation } from "@/lib/navigation";
import { SiteHeader } from "./site-header";

const path = vi.hoisted(() => ({ current: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current }));

let behind: Element[] = [];

beforeEach(() => {
  path.current = "/";
  behind = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("requestAnimationFrame", (run: () => void) => {
    run();
    return 0;
  });
  vi.stubGlobal("matchMedia", () => new EventTarget());
  document.elementsFromPoint = () => behind;
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  Object.defineProperties(document.documentElement, {
    scrollHeight: { value: 3000, configurable: true },
    clientHeight: { value: 1000, configurable: true },
  });
  Object.defineProperty(window, "scrollY", { value: 0, writable: true });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const scrollTo = (y: number) => {
  Object.defineProperty(window, "scrollY", { value: y, writable: true });
  act(() => void window.dispatchEvent(new Event("scroll")));
};
const banner = () => screen.getByRole("banner");

test("the header is wide at the top and compact after scrolling", () => {
  render(<SiteHeader />);
  expect(banner().hasAttribute("data-compact")).toBe(false);
  scrollTo(49);
  expect(banner().hasAttribute("data-compact")).toBe(true);
  scrollTo(0);
  expect(banner().hasAttribute("data-compact")).toBe(false);
});

test("the header shrinks along with the first bit of scrolling", () => {
  render(<SiteHeader />);
  const shrink = () => Number(banner().style.getPropertyValue("--shrink"));
  expect(shrink()).toBe(0);
  scrollTo(130);
  expect(shrink()).toBe(0.5);
  scrollTo(900);
  expect(shrink()).toBe(1);
});

test("the small header opens again soon after the scrolling stops", () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  render(<SiteHeader />);
  scrollTo(600);
  expect(banner().hasAttribute("data-slim")).toBe(true);
  vi.advanceTimersByTime(700);
  expect(banner().hasAttribute("data-slim")).toBe(false);
  vi.useRealTimers();
});

test("the header gets smaller while you read on and opens when you go back", () => {
  render(<SiteHeader />);
  const isSlim = () => banner().hasAttribute("data-slim");
  scrollTo(200);
  expect(isSlim()).toBe(false);
  scrollTo(600);
  expect(isSlim()).toBe(true);
  scrollTo(560);
  expect(isSlim()).toBe(false);
  scrollTo(700);
  scrollTo(0);
  expect(isSlim()).toBe(false);
});

test("progress runs from 0 to 1 and never passes the ends", () => {
  render(<SiteHeader />);
  const progress = () => Number(banner().style.getPropertyValue("--progress"));
  expect(progress()).toBe(0);
  scrollTo(1000);
  expect(progress()).toBe(0.5);
  scrollTo(2100);
  expect(progress()).toBe(1);
  scrollTo(-50);
  expect(progress()).toBe(0);
});

test("the header takes the colours of the zone behind it", () => {
  const zone = document.createElement("section");
  zone.dataset.zone = "orbit";
  const text = zone.appendChild(document.createElement("p"));
  render(<SiteHeader />);
  expect(banner().dataset.zone).toBe("pad");
  behind = [banner(), text, zone];
  scrollTo(600);
  expect(banner().dataset.zone).toBe("orbit");
});

test("the current page is marked", () => {
  path.current = "/glossary";
  render(<SiteHeader />);
  const links = within(screen.getByRole("navigation")).getAllByRole("link");
  expect(links.filter((link) => link.getAttribute("aria-current"))).toHaveLength(1);
  expect(screen.getByRole("link", { current: "page" }).textContent).toBe("Glossary");
});

test("a page below a menu item marks that item", () => {
  path.current = "/rockets/saturn-v";
  render(<SiteHeader />);
  expect(screen.getByRole("link", { current: true }).textContent).toBe("Rockets");
});

test("the menu opens, reports its state and closes when a link is chosen", () => {
  render(<SiteHeader />);
  const button = screen.getByRole("button", { name: "Menu" });
  expect(button.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(button);
  expect(button.getAttribute("aria-expanded")).toBe("true");
  const menu = screen.getByRole("dialog", { name: "Menu" });
  const link = within(menu).getByRole("link", { name: "Glossary" });
  link.addEventListener("click", (event) => event.preventDefault());
  fireEvent.click(link);
  expect((menu as HTMLDialogElement).open).toBe(false);
  expect(button.getAttribute("aria-expanded")).toBe("false");
});

test("the first link skips to the content", () => {
  render(<SiteHeader />);
  expect(screen.getAllByRole("link")[0].getAttribute("href")).toBe("#content");
});

test.each(navigation)("$label leads to a page that exists", ({ href }) => {
  expect(existsSync(`src/app${href}/page.tsx`)).toBe(true);
});
