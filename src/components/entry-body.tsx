import type { Entry } from "@/lib/content/schema";
import { storyLinks } from "@/lib/story-links";
import styles from "./entry-body.module.css";
import { RichText } from "./rich-text";

const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" });

/** An explanation without its heading. Used in the panel and on the entry's own page. */
export function EntryBody({ entry }: { entry: Entry }) {
  const story = storyLinks[entry.id];
  return (
    <div className={styles.body}>
      <p className={styles.summary}>{entry.summary}</p>
      {entry.explanation.map((paragraph) => (
        <p key={paragraph}>
          <RichText>{paragraph}</RichText>
        </p>
      ))}
      {story && (
        <p className={styles.story}>
          <a href={story.href}>{story.label}</a>
        </p>
      )}
      {entry.facts.length > 0 && (
        <>
          <h3>Key facts</h3>
          <dl className={styles.facts}>
            {entry.facts.map((fact) => {
              const source = entry.sources[fact.source - 1];
              return (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>
                    {fact.value}{" "}
                    <a
                      href={source.url}
                      aria-label={`Source: ${source.publisher}, ${source.title}`}
                    >
                      {source.publisher}
                    </a>
                  </dd>
                </div>
              );
            })}
          </dl>
        </>
      )}
      <h3>Sources</h3>
      <ul className={styles.sources}>
        {entry.sources.map((source) => (
          <li key={source.url}>
            <a href={source.url}>{source.title}</a>, {source.publisher}
          </li>
        ))}
      </ul>
      <p className={styles.reviewed}>
        {entry.reviewedOn
          ? `Checked against these sources on ${date.format(new Date(entry.reviewedOn))}.`
          : "Not yet checked against its sources."}
      </p>
    </div>
  );
}
