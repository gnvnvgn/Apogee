"use client";

import { navigation } from "@/lib/navigation";
import { site } from "@/lib/site";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import styles from "./site-header.module.css";

/** The header shrinks along with the page over this distance, from as wide as the page. */
const shrinkOver = 260;
const compactAfter = 48;
/** Further down it becomes smaller still, but only while you are scrolling down. */
const slimAfter = 320;
/** So long without scrolling, in milliseconds, and it opens again. */
const restAfter = 650;

/** Matches the page behind the header: its scroll position and its zone colours. */
function matchPage(header: HTMLElement, moved: number) {
  const { scrollHeight, clientHeight } = document.documentElement;
  const distance = scrollHeight - clientHeight;
  const progress = distance > 0 ? Math.min(Math.max(window.scrollY / distance, 0), 1) : 0;
  header.style.setProperty("--progress", progress.toFixed(4));
  const shrink = Math.min(Math.max(window.scrollY / shrinkOver, 0), 1);
  header.style.setProperty("--shrink", shrink.toFixed(3));
  header.toggleAttribute("data-compact", window.scrollY > compactAfter);
  if (window.scrollY <= slimAfter || moved < -3) header.removeAttribute("data-slim");
  else if (moved > 3) header.setAttribute("data-slim", "");

  const { left, top, width, height } = header.getBoundingClientRect();
  const behind = document
    .elementsFromPoint(left + width / 2, top + height / 2)
    .find((element) => !header.contains(element));
  header.dataset.zone =
    behind?.closest<HTMLElement>("[data-zone]")?.dataset.zone ?? "pad";
}

/** "page" for the page itself, "true" for a page below it, such as one rocket's story. */
function currentMark(pathname: string | undefined, href: string) {
  if (pathname === href) return "page";
  return pathname?.startsWith(`${href}/`) ? "true" : undefined;
}

function Links({ pathname, onSelect }: { pathname?: string; onSelect?: () => void }) {
  const list = useRef<HTMLUListElement>(null);

  /** A light patch glides to the link you point at, and rests on the current page. */
  const light = (target?: Element | null) => {
    const link =
      target?.closest("a") ?? list.current?.querySelector<HTMLElement>("[aria-current]");
    list.current?.toggleAttribute("data-lit", Boolean(link));
    if (!link) return;
    list.current?.style.setProperty("--x", `${link.offsetLeft}px`);
    list.current?.style.setProperty("--w", `${link.offsetWidth}px`);
  };
  useEffect(() => {
    light();
    // The letters may get another width once the font has arrived.
    void document.fonts?.ready.then(() => light());
  }, [pathname]);

  return (
    <ul
      ref={list}
      onPointerOver={({ target }) => light(target as Element)}
      onPointerLeave={() => light()}
      onFocus={({ target }) => light(target)}
      onBlur={() => light()}
    >
      {navigation.map(({ href, label }) => (
        <li key={href}>
          <Link href={href} aria-current={currentMark(pathname, href)} onClick={onSelect}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CurrentLinks({ onSelect }: { onSelect?: () => void }) {
  return <Links pathname={usePathname()} onSelect={onSelect} />;
}

/** The path is unknown while a page for an unlisted address is prepared. */
function NavigationLinks({ onSelect }: { onSelect?: () => void }) {
  return (
    <Suspense fallback={<Links onSelect={onSelect} />}>
      <CurrentLinks onSelect={onSelect} />
    </Suspense>
  );
}

/** A new page can have another length or zone without any scrolling. */
function OnNavigation({ run }: { run: () => void }) {
  const pathname = usePathname();
  useEffect(run, [pathname, run]);
  return null;
}

export function SiteHeader() {
  const header = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [match] = useState(() => {
    let before = 0;
    let rest: ReturnType<typeof setTimeout> | undefined;
    return () => {
      const moved = window.scrollY - before;
      before = window.scrollY;
      if (!header.current) return;
      matchPage(header.current, moved);
      if (moved === 0) return;
      clearTimeout(rest);
      rest = setTimeout(() => header.current?.removeAttribute("data-slim"), restAfter);
    };
  });

  useEffect(() => {
    let frame = 0;
    // At most one check per drawn frame, however often the browser reports scrolling.
    const schedule = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        match();
      });
    };
    const wide = window.matchMedia("(width >= 56rem)");
    const closeWhenWide = () => {
      if (wide.matches) menu.current?.close();
    };
    const size = new ResizeObserver(schedule);
    size.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    wide.addEventListener("change", closeWhenWide);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      wide.removeEventListener("change", closeWhenWide);
    };
  }, [match]);

  const closeMenu = () => menu.current?.close();

  return (
    <header ref={header} className={styles.header}>
      <a className={styles.skip} href="#content">
        Skip to content
      </a>
      <div
        className={styles.bar}
        onPointerDown={() => header.current?.removeAttribute("data-slim")}
      >
        {/* How far you are down the page runs as a light around the edge. */}
        <svg className={styles.surface} aria-hidden="true">
          <rect width="100%" height="100%" rx="28" pathLength="1" />
        </svg>
        <Link className={styles.home} href="/">
          {/* An orbit with Earth low and a satellite at its highest point: the apogee. */}
          <svg viewBox="0 0 20 28" aria-hidden="true">
            <ellipse cx="10" cy="15" rx="7.5" ry="11" />
            <circle cx="10" cy="20" r="3" />
            <circle className={styles.satellite} r="2.5" />
          </svg>
          {site.name}
        </Link>
        <nav className={styles.links} aria-label="Main">
          <NavigationLinks />
        </nav>
        <span id="header-status" className={styles.status} />
        <span className={styles.more} aria-hidden="true" />
        <button
          type="button"
          className={styles.menuButton}
          aria-haspopup="dialog"
          aria-expanded={menuOpen}
          onClick={() => {
            menu.current?.showModal();
            setMenuOpen(true);
          }}
        >
          Menu
        </button>
      </div>
      <dialog
        ref={menu}
        className={styles.menu}
        aria-label="Menu"
        onClose={() => setMenuOpen(false)}
      >
        <div className={styles.menuBar}>
          <button type="button" className={styles.menuButton} onClick={closeMenu}>
            Close
          </button>
        </div>
        <nav aria-label="Main">
          <NavigationLinks onSelect={closeMenu} />
        </nav>
      </dialog>
      <Suspense>
        <OnNavigation run={match} />
      </Suspense>
    </header>
  );
}
