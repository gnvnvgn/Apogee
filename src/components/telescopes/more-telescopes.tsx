import { telescopes } from "@/lib/content/entries";
import Link from "next/link";
import { Arrow } from "../arrow";
import styles from "./telescope.module.css";

/** At the end of a page: the way to the other two telescopes. */
export function MoreTelescopes({ id }: { id: string }) {
  return (
    <nav className={styles.more} aria-label="Other telescopes">
      {telescopes
        .filter((telescope) => telescope.id !== id)
        .map(({ id: other, name, hook }) => (
          <Link key={other} href={`/telescopes/${other}`}>
            <strong>{name}</strong>
            <span>{hook}</span>
            <Arrow />
          </Link>
        ))}
    </nav>
  );
}
