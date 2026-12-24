import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';

import { Saved } from './bits';
import { formatDateTime, formatRecent } from './formats';
import { Panel } from './panel';
import { useAdminData } from './use-admin-data';

const load = () => api.adminGetRatesFeed();

/** Whether exchange rates still arrive, with a way to ask for them now. */
export function RatesFeed({ onChecked }: { onChecked: () => void }) {
  const { data, error, setData, retry } = useAdminData(load);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function check() {
    setChecking(true);
    setFailed(null);
    setDone(false);
    try {
      const status = await api.adminRefreshRates();
      setData(() => status);
      setDone(!status.problem);
      onChecked();
    } catch (e) {
      setFailed(errorMessage(e));
    }
    setChecking(false);
  }

  const time = (iso: string | null) => (iso ? formatDateTime(iso) : 'Never');
  const wrong = failed || data?.problem ? 'Last check failed' : error && !data ? 'Could not be loaded' : null;
  const status = !data ? 'Loading' : data.lastCheckedAt ? `Last check ${formatRecent(data.lastCheckedAt)}` : 'Not checked yet';
  return (
    <Panel name="rates-feed" title="Exchange rates" status={wrong ?? status} problem={Boolean(wrong)}>
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="small">Exchange rates arrive automatically.</AppText>
          {data && (
            <AppText variant="small">
              Last check: {time(data.lastCheckedAt)} · Last success: {time(data.lastSuccessAt)}
            </AppText>
          )}
          {!data && !error && <AppText variant="small">Loading the last check.</AppText>}
        </View>
        {error && !data ? (
          <Button label="Try again" variant="secondary" compact onPress={retry} />
        ) : (
          <Button label="Check now" variant="secondary" compact loading={checking} disabled={!data} onPress={() => void check()} />
        )}
      </View>
      {error && !data && <Notice tone="error">The last check could not be loaded. {error}</Notice>}
      {failed && <Notice tone="error">{failed}</Notice>}
      {data?.problem && !failed && (
        <Notice tone="error">{data.problem}</Notice>
      )}
      <Saved>{done ? 'Checked. This site has the newest rates of the source.' : null}</Saved>
    </Panel>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 240, gap: 2 },
});
