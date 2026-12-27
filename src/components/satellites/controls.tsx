import styles from "./satellites.module.css";

const shapes = {
  West: "M12 4L6 10L12 16",
  East: "M8 4L14 10L8 16",
  North: "M4 12L10 6L16 12",
  South: "M4 8L10 14L16 8",
  Closer: "M10 4V16M4 10H16",
  "Further away": "M4 10H16",
  Pause: "M7 5V15M13 5V15",
  "Go live again": "M7 4L15 10L7 16Z",
};

/** The same as dragging and pinching, for everybody. */
export function Controls({
  isPaused,
  onTurn,
  onZoom,
  onPause,
}: {
  isPaused: boolean;
  onTurn: (longitude: number, latitude: number) => void;
  onZoom: (factor: number) => void;
  onPause: () => void;
}) {
  const buttons: [keyof typeof shapes, () => void][] = [
    ["West", () => onTurn(-1, 0)],
    ["East", () => onTurn(1, 0)],
    ["North", () => onTurn(0, 1)],
    ["South", () => onTurn(0, -1)],
    ["Closer", () => onZoom(1.4)],
    ["Further away", () => onZoom(1 / 1.4)],
    [isPaused ? "Go live again" : "Pause", onPause],
  ];
  return (
    <div className={styles.controls} role="group" aria-label="Move the globe">
      {buttons.map(([name, run], index) => (
        <button key={index} type="button" aria-label={name} title={name} onClick={run}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d={shapes[name]} />
          </svg>
        </button>
      ))}
    </div>
  );
}
