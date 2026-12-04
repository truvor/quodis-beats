import { getAirbitTracksOrEmpty } from "@/lib/marketplaces";

export default async function Airbit() {
  const trackList = await getAirbitTracksOrEmpty();

  return (
    <div className='marketplace-widget md:w-2/3 lg:w-1/2 xl:w-1/3'>
      {trackList.length > 0 ? (
        trackList.map(trackData => (
          <iframe key={trackData.alias}
            src={`https://solo.airbit.com/beat/quodisbeats/${trackData.alias}`}
            width='100%'
            height='215px'
            title={trackData.name}
          ></iframe>
        ))
      ) : (
        <p className='py-8 text-center text-gray-600'>
          Airbit tracks are unavailable right now.{' '}
          <a href='https://airbit.com/quodisbeats' className='underline'
             target='_blank' rel='noopener noreferrer'>
            Browse beats on Airbit
          </a>
        </p>
      )}
    </div>);
};
