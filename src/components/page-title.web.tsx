import Head from 'expo-router/head';

import { APP_NAME } from '@/constants/theme';

export function PageTitle({ children }: { children?: string }) {
  return (
    <Head>
      <title>{children ? `${children} | ${APP_NAME}` : APP_NAME}</title>
    </Head>
  );
}
