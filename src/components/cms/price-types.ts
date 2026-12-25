import type { PriceKind, PricesAdmin } from '@/lib/types';

/** What the parts of the prices page share. */
export interface PricePartProps {
  kind: PriceKind;
  data: PricesAdmin;
  /** Makes one change on the server and loads the result. Throws when the server refuses. */
  work: (change: () => Promise<void>) => Promise<void>;
  /** The same without loading, for a change that is on the screen already. */
  send: (change: () => Promise<void>) => Promise<void>;
  /** Shows something before the server has it, such as a new order. */
  setData: (update: (data: PricesAdmin) => PricesAdmin) => void;
  refresh: () => Promise<void>;
}
