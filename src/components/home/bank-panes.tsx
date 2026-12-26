import type { Href } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { paneProps, type Banks } from '../bank-tabs';
import { TextLink } from '../legal';
import { groupSource } from '../price-parts';
import { AppText } from '../ui/text';
import { numberWidths, PriceTable } from './price-table';

/** One table per bank, on top of each other, so that the card keeps its height when another bank is chosen. */
export function BankPanes({ banks, chosen }: { banks: Banks; chosen: number }) {
  const widths = numberWidths('currency', banks.flatMap(({ items }) => items));
  const tabs = banks.length > 1;
  return (
    <View style={styles.panes}>
      {banks.map(({ outlet: { name, sourceName, sourceUrl }, items }, index) => (
        <View
          key={index}
          {...(tabs && paneProps(index))}
          // The others stay in the page, so that search engines find all rates.
          style={[styles.pane, index !== chosen && styles.away]}>
          <PriceTable kind="currency" label={`Currencies, ${name}`} items={items} widths={widths} />
          <AppText variant="small" style={styles.source}>
            {groupSource(items).day} · Source: {sourceUrl?.startsWith('https://') ? <TextLink href={sourceUrl as Href}>{sourceName}</TextLink> : sourceName}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const WEB = Platform.OS === 'web';

const styles = StyleSheet.create({
  // Grid and visibility are web only. In the apps the card takes the height of the chosen bank.
  panes: (WEB ? { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)' } : {}) as object,
  pane: (WEB ? { gridArea: '1 / 1 / 2 / 2' } : {}) as object,
  away: (WEB ? { visibility: 'hidden' } : { display: 'none' }) as object,
  source: { fontSize: 13, lineHeight: 18 },
});
