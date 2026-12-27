// @vitest-environment node
import type { Launch } from "@/lib/data/launches";
import { expect, test } from "vitest";
import {
  boosterText,
  boosterTexts,
  describeDate,
  isDayKnown,
  known,
  missionText,
  ordinal,
  placeText,
} from "./launch-text";

test.each([
  ["Day", "15 February 2027"],
  ["Morning", "15 February 2027, morning at the launch site"],
  ["Afternoon", "15 February 2027, afternoon at the launch site"],
  ["Week", "Week of 15 February 2027"],
  ["Month", "February 2027"],
  ["Quarter 1", "January to March 2027"],
  ["Quarter 4", "October to December 2027"],
  ["Year Half 2", "July to December 2027"],
  ["Year", "Some time in 2027"],
  ["Fiscal Year", "Budget year 2027"],
  ["Decade", "In the 2020s"],
  ["Something new", "Date not certain"],
  [undefined, "Date not certain"],
])("a date known to the %s reads %s", (precision, text) => {
  expect(describeDate("2027-02-15T00:00:00Z", precision)).toBe(text);
});

test("only these precisions tell us the day", () => {
  const day = (name: string) =>
    isDayKnown({ precision: { name, description: "" } } as Launch);
  expect(["Second", "Hour", "Morning", "Day"].every(day)).toBe(true);
  expect(["Week", "Month", "Quarter 1", "Year"].some(day)).toBe(false);
  expect(isDayKnown({ precision: null } as Launch)).toBe(false);
});

test("placeholder names and texts are not shown as facts", () => {
  expect(known("Unknown Payload")).toBeUndefined();
  expect(known("Crew-14")).toBe("Crew-14");
  const text = (description: string | null) =>
    missionText({ mission: { description } } as Launch);
  expect(text("Details TBD.")).toBeUndefined();
  expect(text(null)).toBeUndefined();
  expect(text(" A weather satellite. ")).toBe("A weather satellite.");
});

test("writes counts and places in words", () => {
  expect([1, 2, 3, 4, 11, 12, 13, 21, 102, 113].map(ordinal)).toEqual(
    ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "102nd", "113th"], // prettier-ignore
  );
  expect(placeText(28.56, -80.58)).toBe("28.6° north, 80.6° west");
  expect(placeText(-39.26, 177.86)).toBe("39.3° south, 177.9° east");
});

test("says about a first stage only what is known", () => {
  const none = { serial: null, flight: null, landing: null, landsAt: null };
  expect(boosterText(none)).toBeUndefined();
  expect(boosterText({ ...none, serial: "Unknown", flight: 3 })).toBeUndefined();
  expect(boosterText({ ...none, serial: "B1", flight: 1 })).toBe(
    "Its first stage, B1, is new.",
  );
  expect(
    boosterText({
      serial: "B2",
      flight: 22,
      landing: "Autonomous Spaceport Drone Ship",
      landsAt: "A ship",
    }),
  ).toBe(
    "Its first stage, B2, is planned for its 22nd flight. It should land on a ship at sea: A ship.",
  );
});

test("three first stages are told together, and afterwards in the past", () => {
  const none = { serial: null, flight: null, landsAt: null };
  const ship = { ...none, landing: "Autonomous Spaceport Drone Ship" };
  const land = { ...none, landing: "Return to Launch Site" };
  expect(boosterTexts([ship, land, land])).toEqual([
    "One of its lower stages should land on a ship at sea.",
    "Two of its lower stages should land back on land, near the launch site.",
  ]);
  expect(boosterTexts([land, land], true)).toEqual([
    "Two of its lower stages were meant to land back on land, near the launch site.",
  ]);
  expect(boosterTexts([{ ...ship, serial: "B2", flight: 5 }], true)).toEqual([
    "Its first stage, B2, made its 5th flight. It was meant to land on a ship at sea.",
  ]);
});
