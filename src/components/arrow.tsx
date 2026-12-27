import ui from "./ui.module.css";

export function Arrow() {
  return (
    <svg className={ui.arrow} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 8H13M8.5 3.5L13 8L8.5 12.5" />
    </svg>
  );
}
