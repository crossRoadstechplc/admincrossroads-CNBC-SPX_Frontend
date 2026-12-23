import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useLoad } from '@/hooks/use-load';
import { api } from '@/lib/api';
import type { Figure } from '@/lib/types';

import { FigureTile } from '../figures';
import { Band } from '../screen';
import { LinkButton } from '../ui/button';
import { SectionTitle } from '../ui/section-title';

/** Market figures: one large, the official dollar rate if it is there, and the others in a ruled grid beside it. */
export function Board({ figures }: { figures: Figure[] }) {
  const breakpoint = useBreakpoint();
  const desktop = breakpoint === 'desktop';
  const first = figures.find((figure) => figure.automatic) ?? figures[0];
  const rest = figures.filter((figure) => figure !== first);
  // Only decides whether there is something to link to.
  const banks = useLoad(useCallback(async () => (first.automatic ? api.getBankRates() : null), [first.automatic]));
  const columns = desktop ? Math.min(3, rest.length) : 2;
  return (
    <Band tone="surface" label="Market figures">
      <SectionTitle action={<LinkButton href="/market-data" label="All market data" variant="secondary" compact />}>
        The board
      </SectionTitle>
      <View style={[styles.board, desktop && styles.boardDesktop]}>
        <View style={[styles.large, desktop && styles.first]}>
          <FigureTile figure={first} large />
          {banks.data && banks.data.rates.length > 0 && (
            <LinkButton
              href={{ pathname: '/market-data', params: { figure: first.id, banks: '1' } }}
              label="Compare banks"
              variant="secondary"
              compact
            />
          )}
        </View>
        {rest.length > 0 && (
          <View style={[styles.rest, desktop && styles.restDesktop]}>
            {rest.map((figure) => (
              <View key={figure.id} style={[styles.cell, { width: `${100 / columns}%` }]}>
                <View style={styles.ruled}>
                  <FigureTile figure={figure} />
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    </Band>
  );
}

const styles = StyleSheet.create({
  board: { gap: Spacing.lg },
  boardDesktop: { flexDirection: 'row', gap: 40 },
  large: { alignItems: 'flex-start', gap: 12 },
  first: { flex: 1 },
  rest: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -12, rowGap: Spacing.md },
  restDesktop: { flex: 2.4 },
  cell: { paddingHorizontal: 12 },
  ruled: { borderTopWidth: 1, borderTopColor: Colors.inputBorder, paddingTop: 10 },
});
