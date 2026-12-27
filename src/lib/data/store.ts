import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export interface Store {
  read(key: string): Promise<unknown>;
  write(key: string, value: unknown): Promise<void>;
}

/** Keeps each source in one JSON file, so a restart never forces a new download. */
export function fileStore(dir: string): Store {
  const file = (key: string) => path.join(dir, `${key}.json`);
  return {
    async read(key) {
      try {
        return JSON.parse(await readFile(file(key), "utf8"));
      } catch {
        return undefined; // Missing or damaged: treat as empty.
      }
    },
    async write(key, value) {
      await mkdir(dir, { recursive: true });
      const temporary = `${file(key)}.${process.pid}.${Date.now()}.tmp`;
      await writeFile(temporary, JSON.stringify(value));
      await rename(temporary, file(key));
    },
  };
}

export const defaultStore = fileStore(process.env.DATA_CACHE_DIR || ".data-cache");
