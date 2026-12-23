export interface LoopState {
  playing?: boolean;
  /** Set when the person started or stopped it with the player's own buttons. */
  wanted?: boolean;
  /** Set when the person changed the sound with the player's own buttons. */
  muted?: boolean;
}

export interface LoopProps {
  title: string;
  /** Seconds. `end` null means to the end of the video. */
  start: number;
  end: number | null;
  play: boolean;
  muted: boolean;
  onState: (state: LoopState) => void;
  /** The browser did not let it start, or the video cannot be played. */
  onRefused: () => void;
}
