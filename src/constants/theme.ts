import '@/global.css';

/** SPX brand colours (from spxafrica.com) in a news layout. Light only. */
export const Colors = {
  primary: '#112241',
  primaryPressed: '#1E3560',
  /** For accents, or for text and icons on navy. Too light for text on white. */
  accent: '#FFB13D',
  /** Headlines and links while hovered. */
  link: '#005594',
  text: '#020817',
  muted: '#56647A',
  border: '#D5DCE6',
  /** Darker than `border`, so form controls stand out enough to be seen. */
  inputBorder: '#8291A7',
  surface: '#F1F5F9',
  /** Behind the words that were searched for. */
  mark: '#FFE3B0',
  background: '#FFFFFF',
  destructive: '#EF4444',
  /** Darker red for text and buttons, where #EF4444 is too light to read. */
  destructiveStrong: '#B91C1C',
  destructiveSurface: '#FEF2F2',
  overlay: 'rgba(2, 8, 23, 0.55)',
  onPrimary: '#FFFFFF',
  /** Second line of text on navy. */
  mutedOnPrimary: '#C3CDDC',
  /** Hairlines on navy. */
  borderOnPrimary: '#3A4D73',
  /** Lighter shapes in the drawn topic pictures. */
  artLow: '#1E3560',
  artMid: '#3B5688',
  artHigh: '#A9B9D3',
  /** Changes in market figures. Always beside an arrow and a sign, never colour alone. */
  up: '#0B6B3A',
  down: '#B91C1C',
  upOnPrimary: '#7ADBA5',
  downOnPrimary: '#FFB0B0',
} as const;

/** Fixed by Google's sign-in branding rules (light button). */
export const GoogleBrand = {
  fill: '#FFFFFF',
  stroke: '#747775',
  text: '#1F1F1F',
  blue: '#4285F4',
  red: '#EA4335',
  yellow: '#FBBC05',
  green: '#34A853',
} as const;

/** One family per weight, so never combine these with `fontWeight`. */
export const Fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const Spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 64 } as const;
export const Radius = 2;
export const Layout = {
  /** Leaves the clear space the CNBC Africa logo needs above and below it. */
  masthead: 80,
  mastheadPhone: 64,
  /** The same to the right of it. */
  logoEdge: 18,
  wide: 1280,
  player: 1040,
  reading: 820,
  form: 720,
  narrow: 420,
  rail: 340,
  touch: 44,
} as const;
export const Breakpoints = {
  tablet: 640,
  /** From here an admin's links fit beside "Search" written out. */
  tabletWide: 768,
  desktop: 1024,
  /** Height. Phones held sideways, and pages zoomed in a lot: bars that stay in view would leave no room for the page. */
  short: 480,
} as const;

export const APP_NAME = 'CNBC-SPX';
