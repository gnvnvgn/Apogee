import styles from "./drawing.module.css";

const PIECE = 66;
const SIDE = PIECE / Math.sqrt(3);
/** The eighteen pieces of the mirror: their middle, and whether they fold. */
export const webbPieces = [-2, -1, 0, 1, 2].flatMap((column) => {
  const count = 5 - Math.abs(column);
  return Array.from({ length: count }, (_, i) => ({
    x: column * 1.5,
    y: ((i - (count - 1) / 2) * PIECE) / SIDE,
  })).filter(({ x, y }) => Math.hypot(x, y) > 0.1);
});

/** One six-sided piece with sides of length 1, drawn a little smaller for a thin gap. */
export const hexagon = (x: number, y: number, size: number) =>
  `M${[0, 1, 2, 3, 4, 5]
    .map((i) => {
      const angle = (i / 3) * Math.PI;
      return `${((x + Math.cos(angle) * 0.96) * size).toFixed(3)} ${((y + Math.sin(angle) * 0.96) * size).toFixed(3)}`;
    })
    .join("L")}Z`;

/** The Webb telescope from the front, simplified. */
export function WebbDrawing({ label }: { label?: string }) {
  return (
    <svg
      className={styles.drawing}
      viewBox="-420 -400 840 800"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <linearGradient id="webb-gold" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffe6a6" />
          <stop offset="0.4" stopColor="#d99a34" />
          <stop offset="0.7" stopColor="#8a5514" />
          <stop offset="1" stopColor="#e9b655" />
        </linearGradient>
        <linearGradient id="webb-sheet" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#59646f" />
          <stop offset="0.35" stopColor="#dfe5ea" />
          <stop offset="0.6" stopColor="#8e99a4" />
          <stop offset="1" stopColor="#4a545f" />
        </linearGradient>
        <linearGradient id="webb-cells" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2f5fae" />
          <stop offset="1" stopColor="#0b1c44" />
        </linearGradient>
      </defs>
      <g data-part="panels">
        <path d="M-46 292H46L62 372H-62Z" fill="url(#webb-cells)" />
        <path className={styles.edge} d="M-46 292H46L62 372H-62ZM0 292V372M-54 332H54" />
      </g>
      <path d="M-58 236H58V296H-58Z" fill="#8b949d" />
      <path className={styles.edge} d="M-58 236H58V296H-58ZM-20 236V296M20 236V296" />
      <g data-part="antenna">
        <path className={styles.arm} d="M84 262V300" />
        <ellipse cx="84" cy="308" rx="26" ry="11" fill="#e6eaed" />
      </g>
      <g data-part="shield">
        {[4, 3, 2, 1, 0].map((i) => (
          <path
            key={i}
            d={`M${-385 + i * 7} ${188 + i * 8}Q-120 ${150 + i * 10} 0 ${150 + i * 10}T${385 - i * 7} ${188 + i * 8}Q180 ${212 + i * 10} 60 ${226 + i * 9}H-60Q-180 ${212 + i * 10} ${-385 + i * 7} ${188 + i * 8}Z`}
            fill={i > 2 ? "#b28b9d" : "url(#webb-sheet)"}
            stroke="rgb(8 12 18 / 0.5)"
          />
        ))}
      </g>
      <path d="M-20 120H20L26 176H-26Z" fill="#20252c" />
      <g data-part="instruments">
        <path d="M-92 60H92V150H-92Z" fill="#aab2ba" />
        <path
          className={styles.edge}
          d="M-92 60H92V150H-92ZM-92 118H92M-30 60V150M34 60V150"
        />
      </g>
      <g data-part="mirror" transform="translate(0 -104)">
        {webbPieces.map(({ x, y }) => (
          <path key={`${x} ${y}`} d={hexagon(x, y, SIDE * 1.12)} fill="url(#webb-gold)" />
        ))}
        <path d={hexagon(0, 0, 24)} fill="#0c1016" />
      </g>
      <g data-part="helper">
        <path
          className={styles.arm}
          strokeWidth="3"
          d="M0 -118L0 -300M-9 -98L-120 72M9 -98L120 72"
        />
        <circle cy="-104" r="25" fill="#1b2027" />
        <circle cy="-104" r="20" fill="url(#webb-gold)" />
      </g>
    </svg>
  );
}
