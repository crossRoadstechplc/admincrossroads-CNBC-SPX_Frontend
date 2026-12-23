import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { formatAsOf, formatNumber, formatValue } from '@/hooks/format';
import type { FigureValue } from '@/lib/types';

import { ChartLine } from './chart-line';
import { AppText } from './ui/text';

const TOP = 12;
const BOTTOM = 28;
const TIP = 168;
const DAY = 86_400_000;
/** Up to this many values, each one is marked, because a line alone would suggest more than there is. */
const MARKED = 12;

/** About four round steps that cover the values. */
function ticksFor(low: number, high: number): number[] {
  const span = high - low || Math.abs(high) * 0.02 || 1;
  const rough = span / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? rough;
  const middle = high === low ? [low - step, high + step] : [low, high];
  const first = Math.floor(middle[0] / step) * step;
  const ticks: number[] = [];
  // Counts steps instead of adding them up, which would collect rounding errors.
  for (let n = 0; n < 12; n++) {
    const tick = first + n * step;
    ticks.push(tick);
    if (tick >= middle[1]) break;
  }
  return ticks;
}

/**
 * One figure over time. Moving over it, touching it, or the arrow keys show the value at each point. Every value is
 * also in the table on the page.
 */
export function LineChart({
  name,
  values,
  decimals,
  unit,
  height,
  daily,
}: {
  name: string;
  /** Oldest first, at least two. */
  values: FigureValue[];
  decimals: number;
  unit: string;
  height: number;
  /** Each value stands for a day in Ethiopia. */
  daily?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  const chart = useMemo(() => {
    const numbers = values.map((v) => v.value);
    const ticks = ticksFor(Math.min(...numbers), Math.max(...numbers));
    const [low, high] = [ticks[0], ticks[ticks.length - 1]];
    const step = ticks[1] - ticks[0];
    const tickDecimals = Math.min(6, Math.max(0, -Math.floor(Math.log10(step) + 1e-9), step % 1 && (step * 10) % 1 ? 2 : 0));
    const labels = ticks.map((tick) => formatNumber(tick, tickDecimals));
    const left = Math.max(...labels.map((label) => label.length)) * 7.5 + 12;
    const right = 8;
    const times = values.map((v) => new Date(v.asOf).getTime());
    const [start, end] = [times[0], times[times.length - 1]];
    const xOf = (time: number) => left + ((time - start) / (end - start || 1)) * (width - left - right);
    const yOf = (value: number) => TOP + (1 - (value - low) / (high - low)) * (height - TOP - BOTTOM);
    // No more dates than days, or the same one would stand there twice.
    const count = Math.min(width < 480 ? 3 : 5, values.length, Math.max(2, Math.floor((end - start) / DAY) + 1));
    const dates = Array.from({ length: count }, (_, i) => start + ((end - start) * i) / (count - 1));
    return {
      left,
      right,
      points: values.map((v, i) => ({ x: xOf(times[i]), y: yOf(v.value) })),
      ticks: ticks.map((tick, i) => ({ y: yOf(tick), label: labels[i] })),
      dates: dates.map((time) => ({ x: xOf(time), label: dateLabel(time, end - start, daily) })),
    };
  }, [values, width, height, daily]);

  const last = values.length - 1;
  const at = active === null ? null : Math.min(active, last);
  const { points, left, right } = chart;

  function pick(x: number) {
    let best = 0;
    points.forEach((point, index) => {
      if (Math.abs(point.x - x) < Math.abs(points[best].x - x)) best = index;
    });
    setActive(best);
  }

  function onKey(key: string): boolean {
    const from = at ?? last;
    const to = { ArrowLeft: from - 1, ArrowDown: from - 1, ArrowRight: from + 1, ArrowUp: from + 1, Home: 0, End: last }[key];
    if (to === undefined) return false;
    setActive(Math.min(last, Math.max(0, to)));
    return true;
  }

  const shown = values[at ?? last];
  const say = (v: FigureValue) => `${formatValue(v.value, decimals, unit)}, ${formatAsOf(v.asOf, daily)}`;
  // Web-only props that React Native's types leave out. Without a mouse, the touch handlers below do the same.
  const web = {
    tabIndex: 0 as const,
    onKeyDown: (event: { key: string; preventDefault(): void }) => onKey(event.key) && event.preventDefault(),
    onBlur: () => setActive(null),
    onPointerMove: (event: { nativeEvent: object }) => pick((event.nativeEvent as { offsetX: number }).offsetX),
    onPointerLeave: () => setActive(null),
  } as object;
  const tipX = at === null ? 0 : Math.min(Math.max(points[at].x - TIP / 2, left), width - TIP);

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ height }}>
      {width > 0 && (
        <>
          <View aria-hidden style={StyleSheet.absoluteFill}>
            {chart.ticks.map((tick) => (
              <View key={tick.label} style={[styles.row, { top: tick.y - 8 }]}>
                <AppText variant="meta" style={[styles.tick, { width: left - 8 }]}>
                  {tick.label}
                </AppText>
                <View style={styles.gridline} />
              </View>
            ))}
            {chart.dates.map((date, index) => (
              <AppText
                key={index}
                variant="meta"
                numberOfLines={1}
                style={[
                  styles.date,
                  index === 0
                    ? { left: date.x }
                    : index === chart.dates.length - 1
                      ? { right, textAlign: 'right' }
                      : { left: date.x - 50, textAlign: 'center' },
                ]}>
                {date.label}
              </AppText>
            ))}
            <ChartLine points={points} width={width} height={height} color={Colors.link} />
            {points.length <= MARKED &&
              points.map((point, index) => (
                <View key={index} style={[styles.dot, { left: point.x - 6, top: point.y - 6 }]} />
              ))}
            {at !== null && <View style={[styles.crosshair, { left: points[at].x, height: height - TOP - BOTTOM }]} />}
            <View style={[styles.dot, { left: points[at ?? last].x - 6, top: points[at ?? last].y - 6 }]} />
          </View>
          {at !== null && (
            <View aria-hidden pointerEvents="none" style={[styles.tip, { left: tipX }]}>
              <AppText variant="label" color={Colors.onPrimary}>
                {formatValue(shown.value, decimals, unit)}
              </AppText>
              <AppText variant="meta" color={Colors.mutedOnPrimary}>
                {formatAsOf(shown.asOf, daily)}
              </AppText>
            </View>
          )}
          <View
            role="slider"
            aria-label={`${name} over time. Use the arrow keys to read each value.`}
            aria-valuemin={0}
            aria-valuemax={last}
            aria-valuenow={at ?? last}
            aria-valuetext={say(shown)}
            {...web}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(event) => pick(event.nativeEvent.locationX)}
            onResponderMove={(event) => pick(event.nativeEvent.locationX)}
            style={[StyleSheet.absoluteFill, styles.touch]}
          />
        </>
      )}
    </View>
  );
}

function dateLabel(time: number, span: number, daily?: boolean): string {
  if (span < DAY) return new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const long = span > 300 * DAY;
  return new Date(time).toLocaleDateString('en-GB', {
    ...(long ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' }),
    timeZone: daily ? 'Africa/Addis_Ababa' : undefined,
  });
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, height: 16, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  tick: { textAlign: 'right', fontVariant: ['tabular-nums'] },
  gridline: { flex: 1, height: 1, backgroundColor: Colors.border },
  date: { position: 'absolute', bottom: 0, width: 100 },
  crosshair: { position: 'absolute', top: TOP, width: 1, backgroundColor: Colors.inputBorder },
  dot: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.background,
    backgroundColor: Colors.link,
  },
  tip: { position: 'absolute', top: 0, width: TIP, paddingVertical: 6, paddingHorizontal: 10, backgroundColor: Colors.primary },
  // Sideways moves read values; up and down still scroll the page.
  touch: { cursor: 'crosshair', touchAction: 'pan-y' } as object,
});
