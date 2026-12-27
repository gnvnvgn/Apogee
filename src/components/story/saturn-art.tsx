import { Bell, Flag, Letters, Part, Seams, Shade } from "./drawing-parts";
import styles from "./drawing.module.css";

/**
 * The parts of the Apollo 11 rocket in metres, up is negative. Our own simplified drawing of
 * the paint that photos of the launch pad show.
 */
const red = "#b3262e";

function First() {
  return (
    <>
      {[-3.3, 3.3, 0].map((x) => (
        <Bell key={x} x={x} y={4.4} width={3} length={4.4} />
      ))}
      {/* Fins and engine covers. */}
      <path d="M-5.05 -9L-7.4 -1.5V-0.4L-4.4 -2.6V-9ZM5.05 -9L7.4 -1.5V-0.4L4.4 -2.6V-9Z" />
      <path fill="url(#dark)" d="M-5.05 -10L-5.6 -3H-2.2L-2.8 -10Z" />
      <path d="M5.05 -10L5.6 -3H2.2L2.8 -10Z" />
      <path d="M-5.05 -4H5.05V-38H-5.05Z" />
      <path fill="url(#dark)" d="M-2.4 -4H2.4V-12.5H-2.4Z" />
      <path fill="url(#silver)" d="M-5.05 -22H5.05V-26.5H-5.05Z" />
      <path
        className={styles.seam}
        d="M-4 -22V-26.5M-3 -22V-26.5M-2 -22V-26.5M-1 -22V-26.5M0 -22V-26.5M1 -22V-26.5M2 -22V-26.5M3 -22V-26.5M4 -22V-26.5"
      />
      <Flag x={0.6} y={25.7} width={3.6} />
      <Seams at={[13, 17.5, 31, 35.4]} width={10.1} />
      <Letters text="USA" x={-2.6} y={37} size={3.2} colour={red} />
      <path d="M-5.05 -38H5.05V-42H-5.05Z" />
      <path fill="url(#dark)" d="M-1.9 -38H2.9V-42H-1.9Z" />
      <Shade y={42} width={10.1} height={1.6} />
      <Shade y={22} width={10.1} height={1.2} />
      <Shade y={10} width={10.1} height={3.5} />
    </>
  );
}

function Second({ apart }: { apart?: boolean }) {
  return (
    <>
      {apart &&
        [-2.7, 2.7, 0].map((x) => <Bell key={x} x={x} y={42} width={2} length={3.2} />)}
      <path d="M-5.05 -42H5.05V-67H-5.05Z" />
      <path fill="url(#dark)" d="M-1.9 -42H2.9V-49H-1.9Z" />
      <Seams at={[49, 54, 60, 64.4]} width={10.1} />
      <Letters text="UNITED" x={-2.9} y={64} size={2.1} colour={red} />
      <Letters text="STATES" x={-0.4} y={64} size={2.1} colour={red} />
      <Flag x={1.3} y={62.8} width={2.8} />
      <Shade y={67} width={10.1} height={1.6} />
      <path d="M-5.05 -67H5.05L3.3 -72.5H-3.3Z" />
      <path
        className={styles.seam}
        d="M-3 -67L-2 -72.5M-1 -67L-0.7 -72.5M1 -67L0.7 -72.5M3 -67L2 -72.5"
      />
    </>
  );
}

function Third({ apart }: { apart?: boolean }) {
  return (
    <>
      {apart && <Bell y={72.5} width={2.2} length={3.2} />}
      <path d="M-3.3 -72.5H3.3V-85H-3.3Z" />
      <path fill="url(#dark)" d="M-3.3 -72.5H3.3V-75H-3.3Z" />
      <path d="M-1.2 -72.5H1.2V-75H-1.2Z" />
      <Seams at={[78.5, 82]} width={6.6} />
      <Letters text="USA" x={-1.2} y={82} size={1.7} colour={red} />
      {/* The computer that steered the whole rocket sat in this ring. */}
      <path fill="url(#dark)" d="M-3.3 -84H3.3V-85H-3.3Z" />
      <Shade y={84} width={6.6} height={1.4} />
    </>
  );
}

function Cover() {
  return (
    <>
      <path d="M-3.3 -85H3.3L1.95 -93.5H-1.95Z" />
      <path
        className={styles.seam}
        d="M-1.1 -85L-0.7 -93.5M1.1 -85L0.7 -93.5M-2.6 -89.3H2.6"
      />
    </>
  );
}

function Craft({ apart }: { apart?: boolean }) {
  return (
    <>
      {apart && <Bell y={93.5} width={2} length={2.4} />}
      <path fill="url(#silver)" d="M-1.95 -93.5H1.95V-98.5H-1.95Z" />
      <path className={styles.seam} d="M-0.7 -93.5V-98.5M0.7 -93.5V-98.5" />
      <path
        fill="url(#dark)"
        d="M-1.75 -96.3H-0.95V-95.6H-1.75ZM0.95 -96.3H1.75V-95.6H0.95Z"
      />
      <path
        fill={apart ? "url(#silver)" : undefined}
        d="M-1.95 -98.5H1.95L0.5 -102H-0.5Z"
      />
      <path fill="url(#dark)" d="M0.3 -99.6H0.9L0.7 -100.3H0.3Z" />
    </>
  );
}

function Tower() {
  return (
    <>
      <path
        className={styles.lattice}
        d="M-0.6 -101.8L-0.3 -105.2M0.6 -101.8L0.3 -105.2M-0.6 -101.8L0.35 -104M0.6 -101.8L-0.35 -104M-0.4 -104L0.3 -105.2"
      />
      <path d="M-0.55 -104.8H0.55L0.35 -106V-110L0 -111L-0.35 -110V-106Z" />
      <path fill="url(#dark)" d="M-0.35 -109.2H0.35V-109.7H-0.35Z" />
    </>
  );
}

const pieces = {
  first: First,
  second: Second,
  third: Third,
  cover: Cover,
  craft: Craft,
  tower: Tower,
};

export type Piece = keyof typeof pieces;

/** Above the third stage everything belongs to the ship that went on to the Moon. */
const about = (name: Piece) =>
  name === "cover" || name === "craft" || name === "tower" ? undefined : name;

/** `apart` shows the engine that was hidden while the parts were still stacked. */
export function Group({
  name,
  className,
  apart = false,
}: {
  name: Piece;
  className?: string;
  apart?: boolean;
}) {
  const Piece = pieces[name];
  return (
    <Part about={about(name)} body={name} className={className}>
      <Piece apart={apart} />
    </Part>
  );
}

/** The lander, standing on `y`: gold foil below, the cabin above. */
export function Lander({ y = 0, legs = false }: { y?: number; legs?: boolean }) {
  return (
    <g transform={`translate(0 ${-y})`} data-body="lander">
      {legs && (
        <>
          <path
            fill="url(#gold)"
            d="M-1.9 -3L-4.5 -0.2L-4.3 -0.1L-1.9 -2.5ZM1.9 -3L4.5 -0.2L4.3 -0.1L1.9 -2.5ZM-1.9 -1.6L-3.9 -0.9L-1.9 -1.4ZM1.9 -1.6L3.9 -0.9L1.9 -1.4Z"
          />
          <path
            fill="url(#silver)"
            d="M-5 -0.2H-3.8L-4 0H-4.8ZM5 -0.2H3.8L4 0H4.8ZM-0.5 -0.15H0.5V0H-0.5Z"
          />
          <path
            fill="none"
            stroke="#f0d58a"
            d="M-0.28 -2.9V-0.15M0.28 -2.9V-0.15M-0.28 -2.5H0.28M-0.28 -2.1H0.28M-0.28 -1.7H0.28M-0.28 -1.3H0.28M-0.28 -0.9H0.28M-0.28 -0.5H0.28"
          />
          <Bell y={1.25} width={1.3} length={0.75} />
        </>
      )}
      <path fill="url(#gold)" d="M-2.1 -1.2H2.1V-3.2H-2.1Z" />
      <path
        className={styles.seam}
        d="M-1.1 -1.2L-0.9 -3.2M1.1 -1.2L0.9 -3.2M-2.1 -2.2H-1M1 -2.2H2.1"
      />
      {/* Turned a little to the side: a fuel tank on the left, the crew's window on the right. */}
      <path fill="url(#gold)" d="M-1 -3.2H-1.8L-2.2 -3.6V-4.7L-1.8 -5.2H-1Z" />
      <path
        fill="url(#silver)"
        d="M-1.2 -3.2V-5.5L-0.7 -6H1.1L1.8 -5.3L2 -4.3L1.6 -3.2Z"
      />
      <path
        fill="url(#cast)"
        stroke="none"
        d="M0.8 -3.2V-4.4L1.2 -5.9L1.8 -5.3L2 -4.3L1.6 -3.2Z"
      />
      <path
        className={styles.seam}
        d="M-0.3 -3.2V-6M0.8 -3.2V-4.4L1.1 -6M-1.2 -4.4H0.8L2 -4.3M-0.3 -5.3H0.95"
      />
      <path fill="url(#dark)" d="M1.15 -5.15L1.7 -4.95L1.3 -4.55Z" />
      <path
        fill="url(#metal)"
        d="M-1.25 -4.9H-0.85V-4.5H-1.25ZM-1.5 -4.8H-1.25V-4.6H-1.5Z"
      />
      <Shade y={3.2} width={4.2} height={0.5} />
      <path fill="url(#metal)" d="M-0.4 -6V-6.6H0.4V-6Z" />
      {legs && (
        <path
          fill="none"
          stroke="#f4f8fa"
          d="M1.2 -5.9L1.9 -6.9M1.5 -7.2Q1.7 -6.6 2.3 -6.7"
        />
      )}
    </g>
  );
}
