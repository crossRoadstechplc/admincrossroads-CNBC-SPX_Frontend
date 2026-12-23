import { View } from 'react-native';

import type { ChartLineProps } from './chart-types';

/** Android and iOS: one thin turned bar for each piece of the line, because the app has no drawing library. */
export function ChartLine({ points, color }: ChartLineProps) {
  return points.slice(1).map((to, index) => {
    const from = points[index];
    // A little longer than the gap, so that the pieces meet at the corners.
    const length = Math.hypot(to.x - from.x, to.y - from.y) + 1;
    return (
      <View
        key={index}
        style={{
          position: 'absolute',
          left: (from.x + to.x) / 2 - length / 2,
          top: (from.y + to.y) / 2 - 1,
          width: length,
          height: 2,
          borderRadius: 1,
          backgroundColor: color,
          transform: [{ rotate: `${Math.atan2(to.y - from.y, to.x - from.x)}rad` }],
        }}
      />
    );
  });
}
