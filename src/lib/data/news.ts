import "server-only";
import { z } from "zod";
import { fetchText } from "./http";
import { parseRows } from "./rows";
import { createSource } from "./source";

export const articleSchema = z
  .object({
    id: z.number(),
    title: z.string(),
    url: z.url({ protocol: /^https?$/ }),
    news_site: z.string(),
    published_at: z.iso.datetime(),
    launches: z.array(z.object({ launch_id: z.string() })),
  })
  .transform((raw) => ({
    id: raw.id,
    title: raw.title,
    url: raw.url,
    site: raw.news_site,
    publishedAt: raw.published_at,
    launchIds: raw.launches.map((launch) => launch.launch_id),
  }));

export type Article = z.output<typeof articleSchema>;

/** Recent articles that are linked to a launch, for "read more" links. */
export const getLaunchNews = createSource({
  key: "news-v1",
  ttlMs: 30 * 60_000,
  load: async () => {
    const json = await fetchText(
      "https://api.spaceflightnewsapi.net/v4/articles/?limit=100&has_launch=true",
    );
    const page = z.object({ results: z.array(z.unknown()) }).parse(JSON.parse(json));
    return parseRows(articleSchema, page.results);
  },
});

export function articlesForLaunch(articles: Article[], launchId: string): Article[] {
  return articles.filter((article) => article.launchIds.includes(launchId));
}
