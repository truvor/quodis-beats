import { getBeatstarsTracks } from "@/lib/marketplaces";

export async function GET() {
  try {
    return Response.json(await getBeatstarsTracks());
  } catch (err) {
    return Response.json(
      {
        error: 'Failed to fetch Beatstars track list',
        details: (err as Error).message,
      },
      { status: 500 },
    );
  }
}
