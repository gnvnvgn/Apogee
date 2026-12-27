import type { Metadata } from "next";
import Link from "next/link";
import styles from "./page.module.css";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className={styles.main}>
      <h1>Page not found</h1>
      <p>There is no page at this address. The link may be old or mistyped.</p>
      <p>
        <Link href="/glossary">Look it up in the glossary</Link> or{" "}
        <Link href="/">go to the start page</Link>.
      </p>
    </main>
  );
}
