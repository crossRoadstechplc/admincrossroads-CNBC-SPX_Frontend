import { StyleSheet, View } from 'react-native';

import { Colors, Fonts, Spacing } from '@/constants/theme';
import { formatAsOf, formatChange, formatNumber, formatValue } from '@/hooks/format';
import type { Figure } from '@/lib/types';

import { HoverLink } from './ui/hover-link';
import { SampleTag } from './ui/sample-tag';
import { AppText } from './ui/text';

/** Change against the value before it: an arrow, a sign and a colour. */
export function Change({ percent, onNavy, large }: { percent: number | null; onNavy?: boolean; large?: boolean }) {
  if (percent === null) return null;
  const rounded = Math.round(percent * 100);
  const up = onNavy ? Colors.upOnPrimary : Colors.up;
  const down = onNavy ? Colors.downOnPrimary : Colors.down;
  const still = onNavy ? Colors.mutedOnPrimary : Colors.muted;
  return (
    <AppText variant="label" color={rounded > 0 ? up : rounded < 0 ? down : still} style={large && styles.changeLarge}>
      <AppText variant="label" aria-hidden color={rounded > 0 ? up : rounded < 0 ? down : still}>
        {rounded > 0 ? '▲ ' : rounded < 0 ? '▼ ' : ''}
      </AppText>
      {formatChange(percent)}
    </AppText>
  );
}

/** Change in birr or points instead of percent. */
export function Difference({ amount, decimals }: { amount: number | null; decimals: number }) {
  if (amount === null) return <AppText variant="meta">New</AppText>;
  const size = formatNumber(Math.abs(amount), decimals);
  if (!Number(size.replaceAll(',', ''))) return <AppText variant="meta">No change</AppText>;
  return (
    <AppText variant="meta" color={amount > 0 ? Colors.up : Colors.down} style={styles.difference}>
      <AppText variant="meta" aria-hidden color={amount > 0 ? Colors.up : Colors.down}>
        {amount > 0 ? '▲ ' : '▼ '}
      </AppText>
      {amount > 0 ? '+' : '−'}
      {size}
    </AppText>
  );
}

/** Says whether a figure is made up, or comes straight from the official source. */
export function FigureTag({ figure, onNavy }: { figure: Figure; onNavy?: boolean }) {
  if (figure.isSample) return <SampleTag onNavy={onNavy} />;
  if (!figure.automatic) return null;
  return (
    <AppText variant="meta" color={onNavy ? Colors.primary : Colors.onPrimary} style={[styles.official, onNavy && styles.officialOnNavy]}>
      Official rate
    </AppText>
  );
}

const valueText = (figure: Figure) =>
  figure.value === null ? 'No value yet' : formatValue(figure.value, figure.decimals, figure.unit);

/** When it was measured and by whom. Always shown with a figure. */
export function sourceLine(figure: Figure): string {
  return [figure.asOf && formatAsOf(figure.asOf, figure.automatic), figure.source && `Source: ${figure.source}`].filter(Boolean).join(' · ');
}

/** One figure that links to its chart. */
export function FigureTile({ figure, large, onNavy }: { figure: Figure; large?: boolean; onNavy?: boolean }) {
  const unit = figure.unit === '%' ? '' : figure.unit;
  const quiet = onNavy ? Colors.mutedOnPrimary : undefined;
  return (
    <HoverLink
      href={{ pathname: '/market-data', params: { figure: figure.id } }}
      onNavy={onNavy}
      look={styles.tile}
      render={(color) => (
        <>
          <View style={styles.name}>
            <AppText variant="label" color={color} style={styles.shrink}>
              {figure.name}
            </AppText>
            <FigureTag figure={figure} onNavy={onNavy} />
          </View>
          <View style={styles.value}>
            <AppText variant={large ? 'numberLarge' : 'number'} color={onNavy ? Colors.onPrimary : undefined}>
              {figure.value === null ? '–' : `${formatNumber(figure.value, figure.decimals)}${figure.unit === '%' ? '%' : ''}`}
            </AppText>
            {unit ? (
              <AppText variant="small" color={quiet}>
                {unit}
              </AppText>
            ) : null}
            <Change percent={figure.changePercent} onNavy={onNavy} large={large} />
          </View>
          <AppText variant="meta" color={quiet}>
            {figure.value === null ? 'No value yet' : sourceLine(figure)}
          </AppText>
        </>
      )}
    />
  );
}

/** A compact line for lists, such as "The numbers" beside an article. */
export function FigureRow({ figure }: { figure: Figure }) {
  return (
    <HoverLink
      href={{ pathname: '/market-data', params: { figure: figure.id } }}
      look={styles.row}
      render={(color) => (
        <>
          <View style={styles.name}>
            <AppText variant="label" color={color} style={styles.shrink}>
              {figure.name}
            </AppText>
            <FigureTag figure={figure} />
          </View>
          <View style={styles.value}>
            <AppText variant="headline">{valueText(figure)}</AppText>
            <Change percent={figure.changePercent} />
          </View>
          <AppText variant="meta">{sourceLine(figure)}</AppText>
        </>
      )}
    />
  );
}

const styles = StyleSheet.create({
  tile: { gap: Spacing.xs, minHeight: 44 },
  row: { gap: 2, paddingVertical: 12, minHeight: 44 },
  name: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.sm, rowGap: 2 },
  value: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: Spacing.sm },
  changeLarge: { fontSize: 18, lineHeight: 24 },
  difference: { fontVariant: ['tabular-nums'] },
  official: {
    alignSelf: 'flex-start',
    fontFamily: Fonts.semibold,
    lineHeight: 14,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: Colors.primary,
  },
  officialOnNavy: { backgroundColor: Colors.onPrimary },
  shrink: { flexShrink: 1 },
});
