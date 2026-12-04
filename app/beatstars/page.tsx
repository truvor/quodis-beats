import { getBeatstarsTracksOrEmpty } from "@/lib/marketplaces";

export default async function Page() {
  const trackList = await getBeatstarsTracksOrEmpty();

  return (
    <div className='marketplace-widget md:w-2/3 lg:w-1/2 xl:w-1/3'>
      {trackList.length > 0 ? (
        trackList.map(track => (
          <iframe key={track.v2Id}
                  src={`https://beatstars.com/embed/track/?id=${track.v2Id}`}
                  width='100%' height='140'
                  style={{border: 'none'}}
                  title={track.title}></iframe>
        ))
      ) : (
        <p className='py-8 text-center text-gray-600'>
          Beatstars tracks are unavailable right now. Please check back later.
        </p>
      )}
    </div>);
};
