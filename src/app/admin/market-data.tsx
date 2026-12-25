import type { Metadata } from 'expo-router/server';
import { useState } from 'react';

import { DailyEntry } from '@/components/cms/daily-entry';
import { FigureHistory } from '@/components/cms/figure-history';
import { FigureManager } from '@/components/cms/figure-manager';
import { toLocalParts } from '@/components/cms/formats';
import { CmsPage } from '@/components/cms/page';
import { RatesFeed } from '@/components/cms/rates-feed';
import { useAdminData } from '@/components/cms/use-admin-data';
import { useUnsavedGuard } from '@/components/cms/use-unsaved-guard';
import { Choice } from '@/components/ui/choice';
import { StateBlock } from '@/components/ui/notice';
import { APP_NAME } from '@/constants/theme';
import { api } from '@/lib/api';

export function generateMetadata(): Metadata {
  return { title: `Market data settings | ${APP_NAME}`, robots: { index: false } };
}

const TABS = [
  { value: 'today', label: 'Today’s values' },
  { value: 'figures', label: 'Figures' },
  { value: 'history', label: 'History' },
] as const;
const load = () => api.adminListFigures();

export default function MarketDataScreen() {
  const { data, error, retry, refresh, setData } = useAdminData(load);
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('today');
  const [values, setValues] = useState<Record<string, string>>({});
  const [when, setWhen] = useState(() => toLocalParts(new Date()));
  const [chosen, setChosen] = useState<string | null>(null);
  const guard = useUnsavedGuard(
    Object.values(values).some((text) => text.trim()),
    'The values you typed have not been saved.',
  );

  return (
    <CmsPage title="Market data" intro="The figures on topic pages and the Market data page. The homepage shows them only while there are no prices.">
      <RatesFeed onChecked={() => void refresh()} />
      <Choice label="Part of market data" options={TABS} value={tab} onChange={setTab} />
      {error && !data ? (
        <StateBlock title="The figures could not be loaded" message={error} onRetry={retry} />
      ) : !data ? (
        <StateBlock loading />
      ) : tab === 'today' ? (
        <DailyEntry
          figures={data}
          values={values}
          when={when}
          onValues={setValues}
          onWhen={setWhen}
          onSaved={(figure) => setData((list) => list.map((f) => (f.id === figure.id ? figure : f)))}
        />
      ) : tab === 'figures' ? (
        <FigureManager
          figures={data}
          onChange={setData}
          onReload={() => void refresh()}
          onHistory={(id) => {
            setChosen(id);
            setTab('history');
          }}
        />
      ) : (
        <FigureHistory figures={data} chosen={chosen} onChoose={setChosen} onDeleted={() => void refresh()} />
      )}
      {guard.dialog}
    </CmsPage>
  );
}
