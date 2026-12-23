import { Redirect, useLocalSearchParams } from 'expo-router';

/** The old address of the page for adding a video. */
export default function OldNewVideo() {
  const params = useLocalSearchParams();
  return <Redirect href={{ pathname: '/admin/videos/new', params }} />;
}
