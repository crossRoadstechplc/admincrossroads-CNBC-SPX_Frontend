import type { ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';

import { Colors } from '@/constants/theme';
import type { TopicSlug } from '@/lib/types';

const { artLow, artMid, artHigh, accent, primary } = Colors;
const pc = (n: number) => `${n}%` as DimensionValue;

/** A rectangle placed by percent of the picture, so one drawing works at every size. */
function Box({ x, y, w, h, color, turn }: { x: number; y: number; w: number; h: number; color: string; turn?: number }) {
  return (
    <View
      style={{
        position: 'absolute',
        left: pc(x),
        top: pc(y),
        width: pc(w),
        height: pc(h),
        backgroundColor: color,
        transform: turn ? [{ rotate: `${turn}deg` }] : undefined,
      }}
    />
  );
}

/** A circle by its centre. Width is in percent of the picture's width. */
function Dot({ x, y, w, color, ring }: { x: number; y: number; w: number; color: string; ring?: boolean }) {
  return (
    <View
      style={{
        position: 'absolute',
        left: pc(x - w / 2),
        // The picture is 16:9, so a circle this wide is 16/9 as high in percent.
        top: pc(y - (w * 16) / 18),
        width: pc(w),
        aspectRatio: 1,
        borderRadius: 9999,
        backgroundColor: ring ? 'transparent' : color,
        borderWidth: ring ? 2 : 0,
        borderColor: color,
      }}
    />
  );
}

/** Rising bars on a shared ground line: an economy growing step by step. */
const economics = (
  <>
    {[22, 30, 38, 50].map((h, i) => (
      <Box key={h} x={20 + i * 12} y={78 - h} w={8} h={h} color={i < 2 ? artLow : artMid} />
    ))}
    <Box x={68} y={14} w={8} h={64} color={accent} />
    <Box x={14} y={80} w={72} h={2.5} color={artHigh} />
  </>
);

/** A public building: steps, columns and a roof beam. */
const policy = (
  <>
    <Box x={24} y={20} w={52} h={7} color={accent} />
    {[28, 40, 52, 64].map((x) => (
      <Box key={x} x={x} y={31} w={7} h={38} color={artMid} />
    ))}
    <Box x={24} y={73} w={52} h={5} color={artHigh} />
    <Box x={19} y={80} w={62} h={5} color={artLow} />
  </>
);

/** Coins changing hands. */
const finance = (
  <>
    <Dot x={34} y={50} w={30} color={artLow} />
    <Dot x={66} y={50} w={30} color={artMid} />
    <Dot x={50} y={50} w={30} color={artHigh} ring />
    <Dot x={50} y={50} w={11} color={accent} />
  </>
);

/** A trading day: each stem is the range, each block the move. */
const markets = (
  <>
    {[
      { x: 18, top: 44, h: 26, stem: 50, color: artLow },
      { x: 32, top: 50, h: 18, stem: 38, color: artMid },
      { x: 46, top: 32, h: 28, stem: 50, color: artLow },
      { x: 60, top: 36, h: 14, stem: 34, color: artMid },
      { x: 74, top: 18, h: 26, stem: 46, color: accent },
    ].map((c) => (
      <View key={c.x} style={StyleSheet.absoluteFill}>
        <Box x={c.x + 3.6} y={c.top + c.h / 2 - c.stem / 2} w={0.8} h={c.stem} color={artHigh} />
        <Box x={c.x} y={c.top} w={8} h={c.h} color={c.color} />
      </View>
    ))}
  </>
);

/** A works with three roofs and one lit window. */
const industries = (
  <>
    <Box x={70} y={16} w={6} h={46} color={artHigh} />
    {[20, 38, 56].map((x) => (
      <View key={x} style={roof(x)}>
        <Box x={-50} y={50} w={150} h={150} color={artMid} turn={-30} />
      </View>
    ))}
    <Box x={20} y={58} w={60} h={26} color={artLow} />
    <Box x={27} y={65} w={7} h={9} color={artMid} />
    <Box x={46} y={65} w={7} h={9} color={accent} />
    <Box x={65} y={65} w={7} h={9} color={artMid} />
  </>
);

function roof(x: number) {
  return { position: 'absolute', left: pc(x), top: pc(36), width: pc(18), height: pc(24), overflow: 'hidden' } as const;
}

/** Points in a network, with one route through it lit. */
const technology = (
  <>
    <Box x={22} y={28} w={56} h={1.4} color={artLow} />
    <Box x={22} y={50} w={56} h={1.4} color={artLow} />
    <Box x={22} y={72} w={56} h={1.4} color={artLow} />
    <Box x={22} y={72} w={18.6} h={1.6} color={accent} />
    <Box x={40.2} y={28} w={0.9} h={45} color={accent} />
    <Box x={40.6} y={28} w={37} h={1.6} color={accent} />
    {[28.7, 50.7, 72.7].flatMap((y) =>
      [22, 40.6, 59.2, 78].map((x) => {
        const lit = (y > 70 && x < 45) || (x === 40.6) || (y < 30 && x > 35);
        return <Dot key={`${x}-${y}`} x={x} y={y} w={lit ? 5 : 4} color={lit ? accent : artMid} />;
      }),
    )}
  </>
);

/** No topic: the rule that opens every section. */
const plain = (
  <>
    <Box x={20} y={40} w={60} h={4} color={artMid} />
    <Box x={20} y={40} w={16} h={4} color={accent} />
    <Box x={20} y={52} w={46} h={3} color={artLow} />
    <Box x={20} y={61} w={34} h={3} color={artLow} />
  </>
);

const ART: Record<TopicSlug, ReactNode> = { economics, policy, finance, markets, industries, technology };

/** The whole drawing, or a closer look at one part of it. Moves are in percent of the picture, after enlarging. */
const VIEWS = [
  { scale: 1, x: 0, y: 0 },
  { scale: 1.7, x: -22, y: 10 },
  { scale: 1.5, x: 24, y: -14 },
  { scale: 2.1, x: -6, y: -20 },
];

/**
 * Our own drawing for each topic, used wherever there is no photo. Fills a 16:9 frame. Stories get different views of
 * it by their `seed`, such as an id, so that a page about one topic does not repeat the same picture.
 */
export function TopicArt({ topic, seed = '' }: { topic: TopicSlug | null; seed?: string }) {
  let sum = 0;
  for (const letter of seed) sum = (sum * 31 + letter.charCodeAt(0)) % 9973;
  const { scale, x, y } = VIEWS[sum % VIEWS.length];
  return (
    <View aria-hidden style={styles.art}>
      <View
        style={{ position: 'absolute', width: pc(scale * 100), height: pc(scale * 100), left: pc(50 - scale * 50 + x), top: pc(50 - scale * 50 + y) }}>
        {(topic && ART[topic]) ?? plain}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { width: '100%', aspectRatio: 16 / 9, backgroundColor: primary, overflow: 'hidden' },
});
