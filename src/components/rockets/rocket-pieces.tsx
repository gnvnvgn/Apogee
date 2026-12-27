import { piecesOf, words } from "@/lib/rocket-pieces";
import { Term } from "../term";
import styles from "./rocket-pieces.module.css";

/** The pieces of a rocket in words. The numbers are those under the loose pieces in 3D. */
export function RocketPieces({ id }: { id: string }) {
  const pieces = piecesOf(id);
  if (!pieces) return null;
  return (
    <ol className={styles.pieces}>
      {pieces.map(({ kind }, i) => {
        const { name, term, text } = words[kind];
        return (
          <li key={kind}>
            <b aria-hidden="true">{i + 1}</b>
            <div>
              <h3>
                <Term id={term}>{name}</Term>
              </h3>
              <p>{text}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
