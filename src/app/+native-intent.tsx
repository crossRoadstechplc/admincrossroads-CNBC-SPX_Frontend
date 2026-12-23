import { routeForLink } from '@/lib/api-http/google.native';

/** Android and iOS only: decides where a link that opens the app leads. */
export async function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    return await routeForLink(path, initial);
  } catch {
    return initial ? '/' : null;
  }
}
