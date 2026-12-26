import { Image } from 'expo-image';

import { useBreakpoint } from '@/hooks/use-breakpoint';

const SPX = { source: require('@/assets/images/spx-logo.png'), ratio: 258 / 103, phone: 34, desktop: 46 };
/** Its usage guide sets 32 as the smallest height. */
const CNBC_AFRICA = { source: require('@/assets/brand/cnbc-africa-1c.png'), ratio: 529 / 288, phone: 32, desktop: 40 };

function Logo({ logo, name }: { logo: typeof SPX; name: string }) {
  const height = useBreakpoint() === 'phone' ? logo.phone : logo.desktop;
  return (
    <Image
      source={logo.source}
      style={{ height, width: height * logo.ratio }}
      contentFit="contain"
      // On the web expo-image leaves out `alt` here, and makes the alt text from this.
      accessibilityLabel={name}
    />
  );
}

export function SpxLogo() {
  return <Logo logo={SPX} name="SPX" />;
}

/** Keep at least 0.45 x its height clear on every side of it. See "Logos" in docs/CONTRACT.md. */
export function CnbcAfricaLogo() {
  return <Logo logo={CNBC_AFRICA} name="CNBC Africa" />;
}
