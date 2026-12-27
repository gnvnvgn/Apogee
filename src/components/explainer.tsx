"use client";

import type { Entry } from "@/lib/content/schema";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { EntryBody } from "./entry-body";
import styles from "./explainer.module.css";
import { Term } from "./term";

interface Request {
  id: string;
  unwritten?: string;
}

const ExplainContext = createContext<((request: Request) => void) | null>(null);

export function useExplain() {
  const explain = useContext(ExplainContext);
  if (!explain) throw new Error("Terms must be inside ExplainerProvider");
  return explain;
}

type Loaded = Record<string, Entry | "failed">;

/** Holds the one explainer panel that every term on the site opens. */
export function ExplainerProvider({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  /** The entries opened one from another. The last one is on screen. */
  const [trail, setTrail] = useState<Request[]>([]);
  const [loaded, setLoaded] = useState<Loaded>({});

  const load = useCallback(async (id: string) => {
    let result: Entry | "failed" = "failed";
    try {
      const response = await fetch(`/api/explain/${id}`);
      if (response.ok) result = (await response.json()) as Entry;
    } catch {
      // Offline or the server is down: the panel says so.
    }
    setLoaded((previous) => ({ ...previous, [id]: result }));
  }, []);

  const explain = useCallback(
    (request: Request) => {
      if (!dialog.current?.open) dialog.current?.showModal();
      setTrail((previous) => [...previous, request]);
      if (!request.unwritten) void load(request.id);
    },
    [load],
  );

  const current = trail.at(-1);
  const entry = current && !current.unwritten ? loaded[current.id] : undefined;
  const title =
    current?.unwritten ?? (entry && entry !== "failed" ? entry.name : "Explanation");

  // Each new entry starts at its heading, so keyboard and screen reader users land there.
  useEffect(() => {
    if (!current) return;
    heading.current?.focus();
    if (dialog.current) dialog.current.scrollTop = 0;
  }, [current]);

  const close = () => dialog.current?.close();

  return (
    <ExplainContext value={explain}>
      {children}
      <dialog
        ref={dialog}
        className={styles.panel}
        aria-labelledby="explainer-title"
        onClose={() => setTrail([])}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className={styles.content}>
          <div className={styles.bar}>
            {trail.length > 1 && (
              <button type="button" onClick={() => setTrail(trail.slice(0, -1))}>
                Back
              </button>
            )}
            <button type="button" className={styles.close} onClick={close}>
              Close
            </button>
          </div>
          <h2 id="explainer-title" ref={heading} tabIndex={-1}>
            {title}
          </h2>
          <div aria-live="polite">
            {current && !current.unwritten && !entry && <p>Loading…</p>}
            {entry === "failed" && <p>We could not load this explanation. Try again.</p>}
          </div>
          {current?.unwritten && (
            <p className={styles.unwritten}>
              We have not written about {current.unwritten} yet. We only publish
              explanations we can check against an official source.{" "}
              <Term id={current.id}>Read the general explanation</Term> instead.
            </p>
          )}
          {entry && entry !== "failed" && (
            <>
              <EntryBody entry={entry} />
              <p className={styles.page}>
                <a href={`/explain/${entry.id}`}>Open this as a page</a>
              </p>
            </>
          )}
        </div>
      </dialog>
    </ExplainContext>
  );
}
