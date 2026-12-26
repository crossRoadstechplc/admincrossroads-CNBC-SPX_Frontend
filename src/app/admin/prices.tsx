import { useLocalSearchParams, useRouter } from 'expo-router';
import type { Metadata } from 'expo-router/server';

import { BankCurrencies } from '@/components/cms/bank-currencies';
import { HeldPrices } from '@/components/cms/held-prices';
import { ManualPrice } from '@/components/cms/manual-price';
import { CmsPage } from '@/components/cms/page';
import { PriceItems } from '@/components/cms/price-items';
import { isPerBank, PRICE_WORDS } from '@/components/cms/price-rules';
import { PriceSources } from '@/components/cms/price-sources';
import type { PricePartProps } from '@/components/cms/price-types';
import { PricesPanel } from '@/components/cms/prices-panel';
import { usePrices } from '@/components/cms/use-prices';
import { PRICE_KINDS } from '@/components/price-parts';
import { hiddenMeta } from '@/components/seo/meta';
import { Choice } from '@/components/ui/choice';
import { Notice, StateBlock } from '@/components/ui/notice';

export function generateMetadata(): Metadata {
  return hiddenMeta('Prices');
}

export default function PricesScreen() {
  const { data, error, retry, refresh, setData, send, work } = usePrices();
  const router = useRouter();
  const params = useLocalSearchParams<{ kind?: string }>();
  const kind = PRICE_KINDS.find((one) => one === params.kind) ?? 'currency';

  const tabs = PRICE_KINDS.map((value) => {
    const waiting = data?.items.reduce((sum, item) => sum + (item.kind === value ? item.held.length : 0), 0);
    return { value, label: `${PRICE_WORDS[value].title}${waiting ? ` (${waiting} to check)` : ''}` };
  });
  const part: PricePartProps | null = data && { kind, data, work, send, setData, refresh };
  return (
    <CmsPage title="Prices">
      {error && !data && <StateBlock title="The prices could not be loaded" message={error} onRetry={retry} />}
      {!error && !data && <StateBlock loading />}
      {part && (
        <>
          {error && <Notice tone="error">The newest state could not be loaded. {error}</Notice>}
          <Choice label="Kind of price" options={tabs} value={kind} onChange={(next) => router.setParams({ kind: next })} />
          <ManualPrice {...part} onPublished={(next) => router.setParams({ kind: next })} />
          <PricesPanel {...part} />
          {/* The keys start each kind afresh, with its own messages. */}
          <HeldPrices key={`held-${kind}`} {...part} />
          {isPerBank(kind, part.data) && <BankCurrencies {...part} />}
          <PriceItems key={`items-${kind}`} {...part} />
          <PriceSources key={`sources-${kind}`} {...part} />
        </>
      )}
    </CmsPage>
  );
}
