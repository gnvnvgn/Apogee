"use client";

import { type FormEvent, useState } from "react";
import type { FoundPlace, PlaceResult } from "@/lib/data/places";
import ui from "../ui.module.css";
import type { Place } from "./passes";
import styles from "./satellites.module.css";

/** Asks where you are: a name, your device, or the middle of the globe. */
export function PlaceSearch({
  middle,
  onPlace,
}: {
  /** The place in the middle of the globe. */
  middle: { latitude: number; longitude: number };
  onPlace: (place: Place) => void;
}) {
  const [found, setFound] = useState<FoundPlace[]>([]);
  const [message, setMessage] = useState("");

  function choose(place: Omit<Place, "chosenAt">) {
    setFound([]);
    setMessage(`Showing passes over ${place.name}.`);
    onPlace({ ...place, chosenAt: Date.now() });
  }
  const chooseFound = ({ name, area, latitude, longitude }: FoundPlace) =>
    choose({ name, area, latitude, longitude });

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("place")).trim();
    if (name.length < 2) return setMessage("Type at least two letters.");
    setFound([]);
    setMessage("Looking…");
    let result: PlaceResult = { status: "unavailable" };
    try {
      const response = await fetch("/api/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (response.ok) result = (await response.json()) as PlaceResult;
    } catch {
      // Offline or the server is down: the message says so.
    }
    if (result.status === "unavailable") {
      return setMessage(
        "We cannot look up places right now. Use your location or the globe instead.",
      );
    }
    const { places } = result;
    if (places.length === 0) {
      return setMessage("We found no place with that name. Is the spelling right?");
    }
    if (places.length === 1) return chooseFound(places[0]);
    setFound(places);
    setMessage("Which one do you mean?");
  }

  function locate() {
    if (!("geolocation" in navigator)) {
      setMessage("Your browser cannot share a location. Type a place instead.");
      return;
    }
    setMessage("Waiting for your location…");
    navigator.geolocation.getCurrentPosition(
      ({ coords: { latitude, longitude } }) =>
        choose({ name: "your location", latitude, longitude }),
      () => setMessage("We did not get your location. Type a place instead."),
      { timeout: 15_000, maximumAge: 600_000 },
    );
  }

  return (
    <div className={styles.where}>
      <form className={styles.field} role="search" onSubmit={search}>
        <label htmlFor="place">Your town or city</label>
        <input
          id="place"
          name="place"
          type="search"
          autoComplete="address-level2"
          maxLength={80}
          placeholder="For example Rotterdam"
        />
        <button type="submit" className={ui.button}>
          Find
        </button>
      </form>
      <p role="status" className={message ? undefined : ui.hidden}>
        {message}
      </p>
      {found.length > 0 && (
        <ul className={styles.results}>
          {found.map((place) => (
            <li key={place.id}>
              <button type="button" onClick={() => chooseFound(place)}>
                {place.name}
                {place.area && <small>{place.area}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.other}>
        <button type="button" onClick={locate}>
          Use my location
        </button>
        <button type="button" onClick={() => choose({ name: "this place", ...middle })}>
          Use the middle of the globe
        </button>
      </div>
    </div>
  );
}
