import { Redirect, useLocalSearchParams } from 'expo-router';

/** The old address of the page for editing a video. */
export default function OldEditVideo() {
  const params = useLocalSearchParams<{ id: string }>();
  return <Redirect href={{ pathname: '/admin/videos/[id]', params }} />;
}
