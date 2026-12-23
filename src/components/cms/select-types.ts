export interface SelectProps<T extends string> {
  label: string;
  /** Still read out by screen readers. */
  hideLabel?: boolean;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  error?: string | null;
  disabled?: boolean;
}
