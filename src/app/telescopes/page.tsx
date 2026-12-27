import { StarSky } from "@/components/star-sky";
import { HubbleDrawing } from "@/components/telescopes/hubble-drawing";
import { Overview } from "@/components/telescopes/overview";
import styles from "@/components/telescopes/overview.module.css";
import { RomanDrawing, TelescopeColours } from "@/components/telescopes/roman-drawing";
import { hexagon, WebbDrawing, webbPieces } from "@/components/telescopes/webb-drawing";
import { Term } from "@/components/term";
import { telescopes } from "@/lib/content/entries";
import type { Metadata } from "next";
import type { CSSProperties } from "react";

export const metadata: Metadata = {
  title: "Hubble, James Webb and Roman side by side",
  description:
    "Three space telescopes at the same scale. Choose one to take it apart and follow it into space.",
};

const drawings = {
  hubble: <HubbleDrawing />,
  webb: <WebbDrawing />,
  roman: <RomanDrawing />,
};
const rows = [
  { name: "Where it is", of: ({ place }: (typeof telescopes)[number]) => place },
  { name: "What it sees", of: ({ light }: (typeof telescopes)[number]) => light },
  { name: "Good at", of: ({ good }: (typeof telescopes)[number]) => good },
];
/** The sides of Webb's pieces, in metres. */
const PIECE = 1.32 / Math.sqrt(3);

export default function TelescopesPage() {
  return (
    <main className={styles.main} data-zone="deep">
      <StarSky />
      <TelescopeColours />
      <div className={styles.first}>
        <div className={styles.opening}>
          <h1>Three eyes in space</h1>
          <p>
            Three <Term id="space-telescope">space telescopes</Term> at the same scale.
            Each one sees something that the others cannot.
          </p>
        </div>
        <Overview
          items={telescopes.map(({ id, name, hook, since, pictures }) => ({
            id,
            name,
            hook,
            since,
            pictures,
            drawing: drawings[id],
          }))}
        />
      </div>

      <section className={styles.block} aria-labelledby="mirrors-title">
        <div className={styles.heading}>
          <h2 id="mirrors-title">A bigger mirror catches more light</h2>
          <p>
            A telescope catches light as a bucket catches rain. These are the main mirrors
            at the same scale, next to someone of 1.7 metres.
          </p>
        </div>
        <ul className={styles.mirrors}>
          {telescopes.map(({ id, name, mirror }) => (
            <li key={id}>
              <svg
                viewBox={`${-mirror / 2} ${-mirror / 2} ${mirror} ${mirror}`}
                style={{ "--wide": mirror, "--high": mirror } as CSSProperties}
                aria-hidden="true"
              >
                {id === "webb" ? (
                  <>
                    <defs>
                      <linearGradient id="mirror-gold" x1="0" x2="1" y1="0" y2="1">
                        <stop offset="0" stopColor="#ffe6a6" />
                        <stop offset="0.45" stopColor="#d99a34" />
                        <stop offset="1" stopColor="#a86d1f" />
                      </linearGradient>
                    </defs>
                    {webbPieces.map(({ x, y }) => (
                      <path
                        key={`${x} ${y}`}
                        d={hexagon(x, y, PIECE)}
                        fill="url(#mirror-gold)"
                      />
                    ))}
                  </>
                ) : (
                  <>
                    <circle r={mirror / 2} fill="url(#roman-mirror)" />
                    <circle r={mirror / 8} fill="#05080e" />
                  </>
                )}
              </svg>
              <div>
                <strong>{mirror} m</strong>
                <span>{name}</span>
              </div>
            </li>
          ))}
          <li>
            <svg
              viewBox="-0.3 0 0.6 1.7"
              style={{ "--wide": 0.6, "--high": 1.7 } as CSSProperties}
              aria-hidden="true"
            >
              <circle cy="0.14" r="0.14" fill="#ffc79a" />
              <path
                d="M-0.22 0.32H0.22L0.27 0.9L0.17 0.85L0.14 1.7H0.02L0 1L-0.02 1.7H-0.14L-0.17 0.85L-0.27 0.9Z"
                fill="#ffc79a"
              />
            </svg>
            <div>
              <strong>1.7 m</strong>
              <span>A person</span>
            </div>
          </li>
        </ul>
      </section>

      <section className={styles.block} aria-labelledby="table-title">
        <h2 id="table-title">What makes each one special</h2>
        <div
          className={styles.scroll}
          tabIndex={0}
          role="region"
          aria-labelledby="table-title"
        >
          <table aria-labelledby="table-title">
            <thead>
              <tr>
                <td />
                {telescopes.map(({ id, name }) => (
                  <th key={id} scope="col">
                    <Term id={id}>{name}</Term>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ name, of }) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  {telescopes.map((telescope) => (
                    <td key={telescope.id}>{of(telescope)}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row">Sources</th>
                {telescopes.map(({ id, sources }) => (
                  <td key={id}>
                    {sources.map(({ title, publisher, url }) => (
                      <a key={url} href={url}>
                        {title}, {publisher}
                      </a>
                    ))}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <p className={styles.note}>
          The telescopes on this page are our own simplified models. Their sizes are to
          scale. Small parts are missing and the colours are approximate.
        </p>
      </section>
    </main>
  );
}
