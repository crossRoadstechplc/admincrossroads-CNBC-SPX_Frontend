import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';

import { Band } from '../screen';
import { AppText } from './text';

/** The navy opening of a page: its name, one sentence, and room for more. */
export function PageIntro({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  const phone = useBreakpoint() === 'phone';
  return (
    <Band tone="navy">
      <View style={styles.words}>
        <View style={styles.accent} />
        <AppText variant={phone ? 'titleSmall' : 'title'} level={1} color={Colors.onPrimary}>
          {title}
        </AppText>
        {text ? (
          <AppText variant={phone ? 'body' : 'lead'} color={Colors.mutedOnPrimary} style={styles.text}>
            {text}
          </AppText>
        ) : null}
      </View>
      {children}
    </Band>
  );
}

const styles = StyleSheet.create({
  words: { gap: 12 },
  accent: { width: 48, height: 4, backgroundColor: Colors.accent },
  text: { maxWidth: 780 },
});
