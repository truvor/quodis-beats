import "server-only";
import { captureException } from "@sentry/nextjs";

const REVALIDATE_SECONDS = 86400;

export type BeatstarsTrack = { v2Id: string; title: string };
export type AirbitTrack = { alias: string; name: string };

async function postGraphql(url: string, body: unknown): Promise<unknown> {
  const result = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    next: { revalidate: REVALIDATE_SECONDS },
  });

  if (!result.ok) {
    throw new Error(`${url} responded with status ${result.status}`);
  }

  return (await result.json()).data;
}

const BEATSTARS_QUERY = `
  query getProfileContentTrackList($memberId: String!, $page: Int, $size: Int) {
    profileTracks(memberId: $memberId, page: $page, size: $size) {
      content {
        v2Id
        title
      }
    }
  }
`;

/** Throws on failure; use `getBeatstarsTracksOrEmpty` in pages. */
export async function getBeatstarsTracks(): Promise<BeatstarsTrack[]> {
  const data = (await postGraphql(
    "https://core.prod.beatstars.net/graphql?op=getProfileContentTrackList",
    {
      operationName: "getProfileContentTrackList",
      query: BEATSTARS_QUERY,
      variables: { memberId: "MR141266", page: 0, size: 5 },
    },
  )) as { profileTracks?: { content?: unknown } } | undefined;

  const content = data?.profileTracks?.content;
  if (!Array.isArray(content)) {
    throw new Error("Beatstars API response has unpredictable structure");
  }
  return content as BeatstarsTrack[];
}

const AIRBIT_QUERY = `
  query SearchBeatsByUser($userId: ID!, $first: Int!, $page: Int!, $search: String!) {
    searchBeatsByUser(
      first: $first
      page: $page
      userId: $userId
      search: $search
      onlyMarketPlace: true
    ) {
      data {
        ... on Beat {
          name
          alias
        }
      }
      paginatorInfo {
        hasMorePages
        total
      }
    }
  }
`;

/** Throws on failure; use `getAirbitTracksOrEmpty` in pages. */
export async function getAirbitTracks(): Promise<AirbitTrack[]> {
  const data = (await postGraphql("https://api.airbit.com/gpl", {
    operationName: "SearchBeatsByUser",
    query: AIRBIT_QUERY,
    variables: { first: 3, page: 1, search: "", userId: "98319" },
  })) as { searchBeatsByUser?: { data?: unknown } } | undefined;

  const tracks = data?.searchBeatsByUser?.data;
  if (!Array.isArray(tracks)) {
    throw new Error("Airbit API response has unpredictable structure");
  }
  return tracks as AirbitTrack[];
}

/**
 * Page-safe wrappers: a third-party outage must never fail the build or the
 * page render. Errors go to Sentry and the page shows its fallback instead.
 */
async function orEmpty<T>(source: string, load: () => Promise<T[]>): Promise<T[]> {
  try {
    return await load();
  } catch (err) {
    captureException(err, { tags: { marketplace: source } });
    return [];
  }
}

export const getBeatstarsTracksOrEmpty = () => orEmpty("beatstars", getBeatstarsTracks);
export const getAirbitTracksOrEmpty = () => orEmpty("airbit", getAirbitTracks);
