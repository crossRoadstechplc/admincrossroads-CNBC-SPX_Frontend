import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AdminGate } from '@/components/admin-gate';
import { CmsMenu } from '@/components/cms/menu';
import { Colors } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';

export default function AdminLayout() {
  const desktop = useBreakpoint() === 'desktop';
  return (
    <AdminGate>
      <View style={[styles.root, desktop && styles.side]}>
        <CmsMenu />
        <View style={styles.page}>
          <Stack screenOptions={{ headerShown: false, contentStyle: styles.content }} />
        </View>
      </View>
    </AdminGate>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  side: { flexDirection: 'row' },
  page: { flex: 1, minWidth: 0 },
  content: { backgroundColor: Colors.background },
});
