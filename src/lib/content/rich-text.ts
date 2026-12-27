export interface TextPart {
  text: string;
  /** Set when the text links to another entry. */
  id?: string;
}

const link = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;

/** Splits "a [[rocket|big rocket]]" into plain text and links to entries. */
export function parseText(source: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of source.matchAll(link)) {
    if (match.index > end) parts.push({ text: source.slice(end, match.index) });
    parts.push({ text: match[2] ?? match[1], id: match[1] });
    end = match.index + match[0].length;
  }
  if (end < source.length) parts.push({ text: source.slice(end) });
  return parts;
}

export const plainText = (source: string) =>
  parseText(source)
    .map((part) => part.text)
    .join("");
