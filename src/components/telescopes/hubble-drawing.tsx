import styles from "./drawing.module.css";

/** The Hubble telescope with its door open, simplified. Uses the colours of the page. */
export function HubbleDrawing({ label }: { label?: string }) {
  return (
    <svg
      className={styles.drawing}
      viewBox="-280 -500 560 1000"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g data-part="panels">
        {[-250, 130].map((x) => (
          <g key={x} transform={`translate(${x} -210)`}>
            <path d="M0 0H120V430H0Z" fill="url(#roman-cell)" />
            <path d="M0 0H120V430H0Z" fill="url(#roman-grid)" />
            <path className={styles.edge} d="M0 0H120V430H0ZM0 215H120" />
          </g>
        ))}
        <path className={styles.arm} d="M-130 5H-70M70 5H130" />
      </g>
      <g data-part="door">
        <ellipse
          cx="0"
          cy="-446"
          rx="78"
          ry="34"
          fill="url(#roman-barrel)"
          transform="translate(0 6)"
        />
        <ellipse cx="0" cy="-444" rx="68" ry="26" fill="#1a2029" />
      </g>
      <g data-part="antennas">
        <path className={styles.arm} d="M-74 60L-118 262M74 60L112 262" />
        <ellipse cx="-122" cy="276" rx="34" ry="16" fill="url(#roman-white)" />
        <ellipse cx="116" cy="276" rx="34" ry="16" fill="url(#roman-white)" />
      </g>
      <g className={styles.barrel}>
        <path
          d="M-76 -406V130L-104 150V452Q0 484 104 452V150L76 130V-406Q0 -380 -76 -406Z"
          fill="url(#roman-barrel)"
        />
        <path
          className={styles.edge}
          d="M-76 -300Q0 -274 76 -300M-76 -160Q0 -134 76 -160M-76 0Q0 26 76 0M-104 150Q0 182 104 150M-104 226Q0 258 104 226M-52 170V462M0 176V468M52 170V462"
        />
        <ellipse cy="-406" rx="76" ry="15" fill="#05080e" />
        <ellipse className={styles.edge} cy="-406" rx="76" ry="15" />
      </g>
      <g data-part="camera">
        <path d="M-44 282Q0 294 44 282V360Q0 372 -44 360Z" fill="url(#roman-white)" />
        <path className={styles.edge} d="M-44 282Q0 294 44 282V360Q0 372 -44 360Z" />
      </g>
      <g data-part="gyros" className={styles.inside}>
        {[-62, 0, 62].map((x) => (
          <g key={x} transform={`translate(${x} 262)`}>
            <path d="M-22 -14H22V14H-22Z" fill="#20262e" />
            <circle cx="-9" r="7" fill="#d9a13a" />
            <circle cx="9" r="7" fill="#d9a13a" />
          </g>
        ))}
      </g>
      <g data-part="mirror" className={styles.mirror}>
        <path d="M-62 -406H-22V196H-62ZM22 -406H62V196H22Z" fill="url(#roman-ray)" />
        <path d="M-62 196L-9 -150H9L62 196Z" fill="#ffe9b8" fillOpacity="0.28" />
        <path d="M-6 -146H6L4 240H-4Z" fill="#fff4d6" fillOpacity="0.85" />
        <ellipse cy="198" rx="68" ry="16" fill="url(#roman-mirror)" />
        <ellipse cy="198" rx="12" ry="4" fill="#0a1220" />
        <ellipse cy="-152" rx="15" ry="5" fill="url(#roman-mirror)" />
      </g>
    </svg>
  );
}
