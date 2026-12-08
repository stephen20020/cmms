import NetInfo from '@react-native-community/netinfo';
import { getApiUrl } from '../config';

/**
 * By default NetInfo decides "internet reachable" by pinging Google. For a
 * self-hosted server that is the wrong question: the app is usable whenever
 * our own API answers (even on a site network with no internet), and useless
 * when it doesn't. Point the reachability check at the API's health endpoint.
 */
export async function configureReachability(): Promise<void> {
  const apiUrl = await getApiUrl();
  NetInfo.configure({
    reachabilityUrl: `${apiUrl}health-check`,
    reachabilityTest: async (response) => response.status === 200,
    reachabilityShortTimeout: 5 * 1000,
    reachabilityLongTimeout: 60 * 1000,
    reachabilityRequestTimeout: 10 * 1000
  });
}
