import { parseText } from "@/lib/content/rich-text";
import { Term } from "./term";

/** Text from `content/`, with its links to other entries. */
export function RichText({ children }: { children: string }) {
  return parseText(children).map(({ text, id }, index) =>
    id ? (
      <Term key={index} id={id}>
        {text}
      </Term>
    ) : (
      text
    ),
  );
}
