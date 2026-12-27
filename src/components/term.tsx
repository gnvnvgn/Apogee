"use client";

import type { MouseEvent, ReactNode } from "react";
import { useExplain } from "./explainer";
import styles from "./term.module.css";

interface TermProps {
  /** The entry to open. */
  id: string;
  /** Set when we have no entry for this name yet. `id` is then the closest general entry. */
  unwritten?: string;
  children: ReactNode;
}

/** Opens an explanation in the panel. Without JavaScript it is a link to the entry's page. */
export function Term({ id, unwritten, children }: TermProps) {
  const explain = useExplain();

  function open(event: MouseEvent) {
    const wantsNewTab = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (wantsNewTab) return;
    event.preventDefault();
    explain({ id, unwritten });
  }

  return (
    <a
      href={`/explain/${id}`}
      className={styles.term}
      aria-haspopup="dialog"
      onClick={open}
    >
      {children}
    </a>
  );
}
