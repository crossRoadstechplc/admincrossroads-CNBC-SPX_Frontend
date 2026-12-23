import type { ChartLineProps } from './chart-types';

export function ChartLine({ points, width, height, color }: ChartLineProps) {
  const line = points.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <svg width={width} height={height} aria-hidden="true" style={{ position: 'absolute', overflow: 'visible' }}>
      <polyline points={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
