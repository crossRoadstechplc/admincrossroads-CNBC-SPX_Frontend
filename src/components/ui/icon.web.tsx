import type { IconProps } from './icon-types';

const HEART = 'M12 20.5 4.2 12.7a5 5 0 0 1 7.1-7.1l.7.7.7-.7a5 5 0 0 1 7.1 7.1z';

/** Inline SVG on the web: the symbol font used by expo-symbols there is about 1 MB. */
export function Icon({ name, size = 18, color, flipped }: IconProps) {
  const line = { fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ flexShrink: 0, transform: flipped ? 'rotate(180deg)' : undefined }}>
      {name === 'heart' && <path d={HEART} {...line} />}
      {name === 'heart-filled' && <path d={HEART} {...line} fill={color} />}
      {name === 'share' && <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v8h14v-8" {...line} />}
      {name === 'eye' && (
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" {...line} />
      )}
      {name === 'play' && <path d="M8 5v14l11-7z" fill={color} />}
      {name === 'pause' && <path d="M7 5h4v14H7zM13 5h4v14h-4z" fill={color} />}
      {(name === 'sound' || name === 'muted') && <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill={color} />}
      {name === 'sound' && <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" {...line} />}
      {name === 'muted' && <path d="m16 9.5 5 5m0-5-5 5" {...line} />}
      {name === 'search' && <path d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zm4.8-1.7L20.5 20.5" {...line} />}
      {name === 'menu' && <path d="M4 7h16M4 12h16M4 17h16" {...line} />}
      {name === 'close' && <path d="m6 6 12 12M18 6 6 18" {...line} />}
      {name === 'read' && <path d="M6 3h12v18H6zM9.5 8h5M9.5 12h5M9.5 16h3" {...line} />}
      {name === 'learn' && <path d="M9.5 17h5M10 20.5h4M8.5 13.5a5.5 5.5 0 1 1 7 0c-.8.7-1 1.5-1 3.5h-5c0-2-.2-2.8-1-3.5z" {...line} />}
      {name === 'arrow' && <path d="M4 12h15m-6-6 6 6-6 6" {...line} />}
      {name === 'chevron' && <path d="m6 9 6 6 6-6" {...line} />}
    </svg>
  );
}
