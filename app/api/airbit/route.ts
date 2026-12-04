import { getAirbitTracks } from "@/lib/marketplaces";

export async function GET() {
  try {
    return Response.json(await getAirbitTracks());
  } catch (err) {
    return Response.json(
      {
        error: 'Failed to fetch Airbit track list',
        details: (err as Error).message,
      },
      { status: 500 },
    );
  }
}
