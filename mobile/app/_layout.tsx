import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from '@/lib/app-state';
import { ThemeProvider, useTheme } from '@/lib/theme';

const Bar = () => <StatusBar style={useTheme().isDark ? 'light' : 'dark'} />;

export default function RootLayout() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <AppProvider>
        <ThemeProvider>
          <Bar />
          <Stack screenOptions={{ headerShown: false, animation: 'none', gestureEnabled: false }} />
        </ThemeProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}
