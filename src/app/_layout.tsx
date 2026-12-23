import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AppHeader } from '@/components/app-header';
import { Colors } from '@/constants/theme';
import { SessionProvider } from '@/hooks/use-session';
import { TopicsProvider } from '@/hooks/use-topics';

if (Platform.OS !== 'web') void SplashScreen.preventAutoHideAsync();

const theme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.primary,
    background: Colors.background,
    card: Colors.background,
    text: Colors.text,
    border: Colors.border,
  },
};

export default function RootLayout() {
  const [loaded, error] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const ready = loaded || Boolean(error);

  useEffect(() => {
    if (ready && Platform.OS !== 'web') void SplashScreen.hideAsync();
  }, [ready]);

  // The web shows the page straight away and swaps the font in, as the server rendered it.
  if (!ready && Platform.OS !== 'web') return null;

  return (
    <ThemeProvider value={theme}>
      <SessionProvider>
        <StatusBar style="dark" />
        <TopicsProvider>
          <View style={styles.root}>
            <AppHeader />
            <Stack screenOptions={{ headerShown: false, contentStyle: styles.content }} />
          </View>
        </TopicsProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  content: { backgroundColor: Colors.background },
});
