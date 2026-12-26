import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from '@/lib/app-state';
import { ThemeProvider, useTheme } from '@/lib/theme';

const Bar = () => <StatusBar style={useTheme().isDark ? 'light' : 'dark'} />;

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <ThemeProvider>
          <Bar />
          <Stack screenOptions={{ headerShown: false, animation: 'none', gestureEnabled: false }} />
        </ThemeProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}
