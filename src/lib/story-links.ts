/** Entries that also have a page of their own to scroll through. */
export const storyLinks: Record<string, { href: string; label: string } | undefined> = {
  "saturn-v": {
    href: "/rockets/saturn-v",
    label: "Follow its flight to the Moon, step by step",
  },
  "space-shuttle": {
    href: "/rockets/space-shuttle",
    label: "Follow a flight to orbit and back, step by step",
  },
  "falcon-9": {
    href: "/rockets/falcon-9",
    label: "Follow the first landing, step by step",
  },
  electron: {
    href: "/rockets/electron",
    label: "Follow the catch by helicopter, step by step",
  },
  roman: {
    href: "/telescopes/roman",
    label: "Take the telescope apart and try it",
  },
  webb: {
    href: "/telescopes/webb",
    label: "Take the telescope apart and see it unfold",
  },
  hubble: {
    href: "/telescopes/hubble",
    label: "Take the telescope apart and fly around Earth",
  },
};
