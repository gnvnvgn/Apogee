import { EntryBody } from "@/components/entry-body";
import { entries, getEntry } from "@/lib/content/entries";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import styles from "../../page.module.css";

// The whole page depends on the id, so there is no useful part to show before it.
export const instant = false;

export const generateStaticParams = () => entries.map(({ id }) => ({ id }));

export async function generateMetadata({
  params,
}: PageProps<"/explain/[id]">): Promise<Metadata> {
  const entry = getEntry((await params).id);
  return entry
    ? { title: entry.name, description: entry.summary }
    : { title: "Page not found" };
}

export default async function ExplainPage({ params }: PageProps<"/explain/[id]">) {
  const entry = getEntry((await params).id);
  if (!entry) notFound();
  return (
    <main className={styles.main}>
      <h1>{entry.name}</h1>
      <EntryBody entry={entry} />
    </main>
  );
}
