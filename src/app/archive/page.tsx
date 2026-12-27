import { Archive } from "@/components/archive/archive";
import styles from "@/components/archive/archive.module.css";
import { moments } from "@/lib/content/entries";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Archive",
  description:
    "Films of the great moments in spaceflight, from the beep of Sputnik to the return to the Moon.",
};

export default function ArchivePage() {
  return (
    <main className={styles.main} data-zone="deep">
      <Archive moments={moments} />
    </main>
  );
}
