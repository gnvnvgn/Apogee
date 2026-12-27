import styles from "./drawing.module.css";

/** Shared colours. Put this on the page once. */
export function TelescopeColours() {
  const across = { x1: 0, x2: 1, y1: 0, y2: 0 };
  return (
    <svg className={styles.colours} aria-hidden="true">
      <defs>
        <linearGradient id="roman-barrel" {...across}>
          <stop offset="0" stopColor="#1a222d" />
          <stop offset="0.16" stopColor="#5f6e7d" />
          <stop offset="0.36" stopColor="#dfe6eb" />
          <stop offset="0.5" stopColor="#aab6c0" />
          <stop offset="0.78" stopColor="#4c5967" />
          <stop offset="1" stopColor="#141b25" />
        </linearGradient>
        <linearGradient id="roman-foil" {...across}>
          <stop offset="0" stopColor="#5a3510" />
          <stop offset="0.3" stopColor="#e9b45c" />
          <stop offset="0.45" stopColor="#ffe3a4" />
          <stop offset="0.7" stopColor="#b9782a" />
          <stop offset="1" stopColor="#43260b" />
        </linearGradient>
        <linearGradient id="roman-white" {...across}>
          <stop offset="0" stopColor="#8793a0" />
          <stop offset="0.35" stopColor="#f3f6f8" />
          <stop offset="1" stopColor="#7a8692" />
        </linearGradient>
        <linearGradient id="roman-copper" {...across}>
          <stop offset="0" stopColor="#3a1d14" />
          <stop offset="0.45" stopColor="#d98d63" />
          <stop offset="1" stopColor="#4d271a" />
        </linearGradient>
        <linearGradient id="roman-visor" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#4a5563" />
          <stop offset="1" stopColor="#0c1119" />
        </linearGradient>
        <linearGradient id="roman-mirror" {...across}>
          <stop offset="0" stopColor="#6d8ba6" />
          <stop offset="0.45" stopColor="#ffffff" />
          <stop offset="1" stopColor="#7f9db8" />
        </linearGradient>
        <linearGradient id="roman-ray" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#ffe9b8" stopOpacity="0" />
          <stop offset="0.35" stopColor="#ffe9b8" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffe9b8" stopOpacity="0.75" />
        </linearGradient>
        <linearGradient id="roman-cell" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2f5fae" />
          <stop offset="0.5" stopColor="#15316b" />
          <stop offset="1" stopColor="#0b1c44" />
        </linearGradient>
        <pattern id="roman-grid" width="15" height="21" patternUnits="userSpaceOnUse">
          <path
            d="M0 0H15M0 0V21"
            fill="none"
            stroke="#8fb4e8"
            strokeOpacity="0.4"
            strokeWidth="1"
          />
        </pattern>
      </defs>
    </svg>
  );
}

function Panel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M1 -236H59V196H1Z" fill="url(#roman-cell)" />
      <path d="M1 -236H59V196H1Z" fill="url(#roman-grid)" />
      <path className={styles.edge} d="M1 -236H59V196H1Z" />
    </g>
  );
}

/**
 * The telescope as seen from its shady side, simplified. `--panels`, `--antenna` and
 * `--visor` run from 0, folded, to 1. Without them everything is unfolded.
 */
export function RomanDrawing({ label }: { label?: string }) {
  return (
    <svg
      className={styles.drawing}
      viewBox="-240 -500 480 1000"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <g data-part="panels">
        <g className={styles.left}>
          <Panel x={-215} />
          <Panel x={-155} />
        </g>
        <g className={styles.right}>
          <Panel x={95} />
          <Panel x={155} />
        </g>
        <Panel x={-60} />
        <Panel x={0} />
      </g>

      <g data-part="visor">
        <g className={styles.visor}>
          <path
            d="M-95 -300L-104 -418Q-60 -474 0 -476Q60 -474 104 -418L95 -300Z"
            fill="url(#roman-visor)"
          />
          <path
            className={styles.edge}
            d="M-95 -300L-104 -418Q-60 -474 0 -476Q60 -474 104 -418L95 -300M-34 -318L-40 -466M34 -318L40 -466"
          />
        </g>
      </g>

      <g data-part="antenna">
        <g className={styles.antenna}>
          <path className={styles.arm} d="M-40 356L-92 424" />
          <ellipse
            cx="-110"
            cy="438"
            rx="56"
            ry="24"
            transform="rotate(-24 -110 438)"
            fill="url(#roman-white)"
          />
          <ellipse
            cx="-107"
            cy="443"
            rx="46"
            ry="17"
            transform="rotate(-24 -107 443)"
            fill="#c5d0d9"
          />
          <path className={styles.arm} d="M-107 443L-94 474" />
          <circle cx="-94" cy="476" r="5" fill="#f3f6f8" />
        </g>
      </g>

      {/* The spacecraft below: computers, fuel and small engines. */}
      <g>
        <path d="M-112 226L-58 240V356L-112 334Z" fill="#8a5a1f" />
        <path d="M112 226L58 240V356L112 334Z" fill="#6d4415" />
        <path d="M-58 240H58V356H-58Z" fill="url(#roman-foil)" />
        <path
          className={styles.edge}
          d="M-58 240V356M58 240V356M-58 298H58M0 240V356M-112 280L-58 298M112 280L58 298"
        />
        <path d="M-44 356H44L36 372H-36Z" fill="#59636e" />
        <path d="M-22 372H-10L-6 388H-26ZM10 372H22L26 388H6Z" fill="#8c97a3" />
      </g>

      {/* The frame that carries the instruments. */}
      <path
        className={styles.truss}
        d="M-88 150L-50 240L-10 150L30 240L70 150L96 240M-88 150H88M-104 238H104"
      />
      <g data-part="coronagraph">
        <path d="M-122 168L-112 158H-34L-44 168V226H-122Z" fill="url(#roman-copper)" />
        <path
          className={styles.edge}
          d="M-122 168H-44V226M-44 168L-34 158M-122 196H-44"
        />
      </g>
      <g data-part="camera">
        <path d="M18 160L32 148H140L126 160V244H18Z" fill="url(#roman-white)" />
        <path
          className={styles.edge}
          d="M18 160H126V244M126 160L140 148M18 181H126M18 202H126M18 223H126M54 160V244M90 160V244"
        />
      </g>

      <g data-part="barrel" className={styles.barrel}>
        <path
          d="M-95 -300V138Q0 172 95 138V-300Q0 -268 -95 -300Z"
          fill="url(#roman-barrel)"
        />
        <path
          className={styles.edge}
          d="M-95 -180Q0 -148 95 -180M-95 -60Q0 -28 95 -60M-95 60Q0 92 95 60M-52 -287V157M0 -284V155M52 -287V157"
        />
      </g>
      <g className={styles.barrel}>
        <ellipse cy="-300" rx="95" ry="17" fill="#05080e" />
        <ellipse className={styles.edge} cy="-300" rx="95" ry="17" />
      </g>

      {/* Inside the barrel. It shows when this part is chosen. */}
      <g data-part="mirror" className={styles.mirror}>
        <path d="M-78 -300H-40L-40 92H-78ZM40 -300H78V92H40Z" fill="url(#roman-ray)" />
        <path d="M-78 92L-12 -206H12L78 92Z" fill="#ffe9b8" fillOpacity="0.28" />
        <path d="M-7 -200H7L4 128H-4Z" fill="#fff4d6" fillOpacity="0.85" />
        <ellipse cy="98" rx="86" ry="22" fill="#33475a" />
        <ellipse cy="92" rx="86" ry="20" fill="url(#roman-mirror)" />
        <ellipse cy="92" rx="13" ry="4" fill="#0a1220" />
        <path className={styles.edge} d="M-88 -196L-20 -208M88 -196L20 -208" />
        <ellipse cy="-208" rx="22" ry="6" fill="url(#roman-mirror)" />
      </g>
    </svg>
  );
}
