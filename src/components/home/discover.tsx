import Image from "next/image";
import Link from "next/link";
import { Arrow } from "../arrow";
import styles from "./home.module.css";

interface Place {
  id: string;
  href: string;
  /** Its width and height in pixels; the file has the name of the place. */
  size: [width: number, height: number];
  name: string;
  /** What the button in the first screen says. */
  door?: string;
  text: string;
  sizes: string;
}

/** The pictures are made from our own 3D models, so they show what waits behind the link. */
const places: Place[] = [
  {
    id: "mars",
    href: "/planets/mars",
    size: [1700, 1730],
    name: "Mars",
    door: "Discover Mars",
    text: "Fly through its thin air, land on its red ground and look inside.",
    sizes: "(width >= 48rem) 62vw, 110vw",
  },
  {
    id: "roman",
    href: "/telescopes/roman",
    size: [778, 1522],
    name: "Nancy Grace Roman",
    door: "Discover Nancy Grace Roman",
    text: "A space telescope with a very wide view. See how it unfolds.",
    sizes: "(width >= 48rem) 26vw, 50vw",
  },
  {
    id: "rocket",
    href: "/simulator",
    size: [511, 1375],
    name: "Fly it yourself",
    door: "Build and fly a rocket",
    text: "Pick the engines and tanks, light them, and steer your rocket to orbit.",
    sizes: "(width >= 48rem) 24vw, 45vw",
  },
  {
    id: "saturn",
    href: "/planets/saturn",
    size: [1500, 691],
    name: "Saturn",
    door: "Discover Saturn",
    text: "Pass its rings and sink into its clouds.",
    sizes: "(width >= 48rem) 60vw, 100vw",
  },
  {
    id: "webb",
    href: "/telescopes/webb",
    size: [955, 901],
    name: "James Webb",
    text: "Watch the golden mirror fold open.",
    sizes: "(width >= 48rem) 36vw, 80vw",
  },
  {
    id: "hubble",
    href: "/telescopes/hubble",
    size: [998, 1375],
    name: "Hubble",
    text: "Ride along from launch to orbit.",
    sizes: "(width >= 48rem) 26vw, 55vw",
  },
];

function Picture({ id, size, sizes }: Pick<Place, "id" | "size" | "sizes">) {
  const [width, height] = size;
  return <Image src={`/home/${id}.webp`} alt="" {...{ width, height, sizes }} />;
}

/** Straight from the first screen to a place worth seeing. */
export function Doors() {
  return (
    <nav className={styles.doors} aria-label="Discover">
      <ul>
        {places.map(
          ({ id, href, size, door }) =>
            door && (
              <li key={id} data-place={id}>
                <Link href={href}>
                  <span>
                    <Picture id={id} size={size} sizes="96px" />
                  </span>
                  {door}
                </Link>
              </li>
            ),
        )}
      </ul>
    </nav>
  );
}

export function Discover() {
  return (
    <ul className={styles.places}>
      {places.map(({ id, href, size, name, text, sizes }) => (
        <li key={id} data-place={id}>
          <Picture id={id} size={size} sizes={sizes} />
          <div>
            <h3>
              <Link href={href}>
                {name.split(" ").slice(0, -1).join(" ")}{" "}
                <span>
                  {name.split(" ").at(-1)} <Arrow />
                </span>
              </Link>
            </h3>
            <p>{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
