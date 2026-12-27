import { Redirect } from 'expo-router';

/** Nearby mosques is a tab now; older links land there. */
export default function NearbyMosquesRoute() {
  return <Redirect href="/mosques" />;
}
