import type { Word } from "@/lib/content/word-map";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { ExplainerProvider } from "../explainer";
import { Glossary } from "./glossary";

const word = (id: string, name: string, kind: Word["kind"], summary: string): Word => ({
  id,
  name,
  kind,
  summary,
  x: 0,
  y: 0,
  links: [],
});
const words = [
  word("orbit", "Orbit", "term", "A path around a planet."),
  word("electron", "Électron", "rocket", "A small rocket."),
];
const kinds = [
  { kind: "term", title: "Space words" },
  { kind: "rocket", title: "Rockets" },
] as const;

beforeEach(() => {
  render(
    <ExplainerProvider>
      <Glossary words={words} kinds={kinds} />
    </ExplainerProvider>,
  );
});
afterEach(cleanup);

const names = () => screen.queryAllByRole("listitem").map((item) => item.textContent);
const search = (value: string) =>
  fireEvent.change(screen.getByRole("searchbox"), { target: { value } });

test("searching ignores capitals and accents, and also reads the summaries", () => {
  expect(names()).toHaveLength(2);
  search("ELEC");
  expect(names()).toEqual([expect.stringContaining("Électron")]);
  search("planet");
  expect(names()).toEqual([expect.stringContaining("Orbit")]);
});

test("a kind narrows the list, and an empty result offers a way back", () => {
  fireEvent.click(screen.getByRole("radio", { name: "Rockets" }));
  expect(names()).toEqual([expect.stringContaining("Électron")]);
  search("zzz");
  expect(names()).toEqual([]);
  fireEvent.click(screen.getByRole("button", { name: "Show all words" }));
  expect(names()).toHaveLength(2);
});
