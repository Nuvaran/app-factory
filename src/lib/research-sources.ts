import type { JsonObject } from "@/lib/llm-provider";

export type ResearchSignal = {
  source: "reddit" | "hacker_news" | "app_store" | "x";
  title: string;
  snippet: string;
  url: string;
  score?: number;
};

export async function collectResearchSignals(query: string, market: string): Promise<ResearchSignal[]> {
  const searchQuery = `${query} ${market} pain problem complaint`;
  const results = await Promise.allSettled([
    fetchRedditSignals(searchQuery),
    fetchHackerNewsSignals(searchQuery),
    fetchAppStoreSignals(query),
    fetchXSignals(searchQuery),
  ]);

  return results
    .flatMap((result) => (result.status === "fulfilled" ? result.value : []))
    .slice(0, 24);
}

async function fetchRedditSignals(query: string): Promise<ResearchSignal[]> {
  const data = await fetchJson<{
    data?: {
      children?: Array<{
        data?: {
          title?: string;
          selftext?: string;
          permalink?: string;
          score?: number;
        };
      }>;
    };
  }>(`https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&sort=relevance&limit=8`);

  return (
    data.data?.children?.map((item) => ({
      source: "reddit" as const,
      title: item.data?.title || "Reddit discussion",
      snippet: compact(item.data?.selftext || item.data?.title || ""),
      url: item.data?.permalink ? `https://www.reddit.com${item.data.permalink}` : "https://www.reddit.com/search",
      score: item.data?.score,
    })) ?? []
  ).filter((signal) => signal.snippet);
}

async function fetchHackerNewsSignals(query: string): Promise<ResearchSignal[]> {
  const data = await fetchJson<{
    hits?: Array<{
      title?: string;
      story_title?: string;
      comment_text?: string;
      url?: string;
      objectID?: string;
      points?: number;
    }>;
  }>(`https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&tags=story&hitsPerPage=8`);

  return (
    data.hits?.map((hit) => ({
      source: "hacker_news" as const,
      title: hit.title || hit.story_title || "Hacker News discussion",
      snippet: compact(hit.comment_text || hit.title || hit.story_title || ""),
      url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
      score: hit.points,
    })) ?? []
  ).filter((signal) => signal.snippet);
}

async function fetchAppStoreSignals(query: string): Promise<ResearchSignal[]> {
  const data = await fetchJson<{
    results?: Array<{
      trackName?: string;
      description?: string;
      averageUserRating?: number;
      userRatingCount?: number;
      trackViewUrl?: string;
      genres?: string[];
    }>;
  }>(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=software&limit=8`);

  return (
    data.results?.map((app) => ({
      source: "app_store" as const,
      title: app.trackName || "App Store app",
      snippet: compact(
        `${app.description || ""} Rating: ${app.averageUserRating ?? "n/a"} from ${app.userRatingCount ?? 0} ratings. Categories: ${(app.genres ?? []).join(", ")}`,
      ),
      url: app.trackViewUrl || "https://www.apple.com/app-store/",
      score: app.userRatingCount,
    })) ?? []
  ).filter((signal) => signal.snippet);
}

async function fetchXSignals(query: string): Promise<ResearchSignal[]> {
  const token = process.env.X_BEARER_TOKEN;
  if (!token) {
    return [];
  }

  const data = await fetchJson<{
    data?: Array<{ id: string; text: string }>;
  }>(
    `https://api.x.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=10&tweet.fields=public_metrics`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  return (
    data.data?.map((tweet) => ({
      source: "x" as const,
      title: "X recent post",
      snippet: compact(tweet.text),
      url: `https://x.com/i/web/status/${tweet.id}`,
    })) ?? []
  );
}

async function fetchJson<T extends JsonObject>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(12000),
    headers: {
      "User-Agent": "AppFactoryResearchBot/0.1",
      Accept: "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`Research source failed: ${response.status} ${url}`);
  }

  return (await response.json()) as T;
}

function compact(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 420);
}
