import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useBreakpoint } from '@/hooks/use-breakpoint';

const SPX = { source: require('@/assets/images/spx-logo.png'), ratio: 258 / 103 };
const CNBC_AFRICA = { source: require('@/assets/brand/cnbc-africa-1c.png'), ratio: 529 / 288 };

/** Height of the CNBC Africa logo. Its usage guide sets 32 as the smallest. */
const HEIGHT = { phone: 32, desktop: 40 } as const;

/**
 * The SPX and CNBC Africa logos, as two separate, unaltered images.
 * Keep at least 0.45 x the CNBC Africa logo's height clear on every side of it. See "Logos" in docs/CONTRACT.md.
 */
export function BrandLogo() {
  const height = useBreakpoint() === 'phone' ? HEIGHT.phone : HEIGHT.desktop;
  const spx = Math.round(height * 0.9);
  return (
    <View style={[styles.row, { gap: Math.ceil(height * 0.65) }]}>
      <Image source={SPX.source} style={{ height: spx, width: spx * SPX.ratio }} contentFit="contain" alt="SPX" />
      <Image
        source={CNBC_AFRICA.source}
        style={{ height, width: height * CNBC_AFRICA.ratio }}
        contentFit="contain"
        alt="CNBC Africa"
      />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });
