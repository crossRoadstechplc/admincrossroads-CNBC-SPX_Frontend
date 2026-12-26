export interface WhenProps {
  /** 2026-12-31, on this device's clock. */
  date: string;
  /** 17:00. Left out where only the day counts. */
  time?: string;
  onChange: (date: string, time: string) => void;
  error?: string | null;
}
