interface Rocket {
  id: string;
  name: string;
  height: number;
}

/** One sentence about the difference in height. */
export function compareHeights(first: Rocket, second: Rocket) {
  if (first.id === second.id) return "Choose two different rockets to compare them.";
  const [tall, short] = first.height >= second.height ? [first, second] : [second, first];
  const difference = Math.round(tall.height - short.height);
  if (difference === 0) return `${tall.name} and ${short.name} are about equally tall.`;
  const times = Math.round((tall.height / short.height) * 10) / 10;
  const metres = `${difference} ${difference === 1 ? "metre" : "metres"}`;
  const ratio = times >= 1.2 ? ` That is ${times} times as tall.` : "";
  return `${tall.name} is about ${metres} taller than ${short.name}.${ratio}`;
}
