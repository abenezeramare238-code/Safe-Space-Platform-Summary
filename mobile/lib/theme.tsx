import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, useColorScheme, useWindowDimensions, type ViewStyle } from 'react-native';
import { useApp } from '@/lib/app-state';
import * as store from '@/lib/store';

// `sos` (crimson) is only for emergencies. Errors, delete buttons and recording use other colours.
const light = {
  sky: ['#EAF5F2', '#CFE3E4'] as [string, string], card: '#FFFFFF', raised: '#F1F8F6', line: '#B9D0D1', control: '#6B898D',
  text: '#12323A', soft: '#45636A', brand: '#1F5F66', onBrand: '#FFFFFF', foam: '#CDEBE2', onFoam: '#12454A',
  exit: '#12323A', onExit: '#FFFFFF', glow: 'rgba(31,95,102,0.28)', sos: '#B8112F', sosDeep: '#8E0B23', onSos: '#FFFFFF',
};
export type Palette = typeof light;
const dark: Palette = {
  sky: ['#0D2228', '#17424A'], card: '#17363D', raised: '#1E434B', line: '#33606A', control: '#7FA5A9',
  text: '#E8F4F1', soft: '#AFC9CA', brand: '#93D7C7', onBrand: '#0C2A2E', foam: '#24565C', onFoam: '#DDF4EC',
  exit: '#E8F4F1', onExit: '#12323A', glow: 'rgba(147,215,199,0.35)', sos: '#C9183A', sosDeep: '#A01230', onSos: '#FFFFFF',
};
export const radius = 20;

export type Appearance = 'system' | 'light' | 'dark';
interface Theme { color: Palette; isDark: boolean; appearance: Appearance; setAppearance: (next: Appearance) => void; still: boolean }
const Context = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { ready } = useApp();
  const system = useColorScheme();
  const [appearance, set] = useState<Appearance>('system');
  const [still, setStill] = useState(false);
  useEffect(() => { if (ready) void store.read<Appearance>('appearance', 'system').then(set); }, [ready]);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setStill, () => undefined); }, []);
  const setAppearance = useCallback((next: Appearance) => { set(next); void store.write('appearance', next); }, []);
  const isDark = appearance === 'system' ? system === 'dark' : appearance === 'dark';
  const value = useMemo(() => ({ color: isDark ? dark : light, isDark, appearance, setAppearance, still }), [isDark, appearance, setAppearance, still]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useTheme(): Theme {
  const value = useContext(Context);
  if (!value) throw new Error('useTheme needs ThemeProvider');
  return value;
}

/** Styles that follow light and dark mode. */
export function themed<T extends StyleSheet.NamedStyles<T>>(make: (color: Palette) => T & StyleSheet.NamedStyles<any>): () => T {
  const sheets = new Map<Palette, T>();
  return () => {
    const { color } = useTheme();
    if (!sheets.has(color)) sheets.set(color, StyleSheet.create(make(color)) as T);
    return sheets.get(color)!;
  };
}

export function useLayout() {
  const { width, height } = useWindowDimensions();
  return {
    width, height,
    /** A phone on its side: the menu moves to the left. */
    rail: width > height && height < 500,
    small: width < 360,
    wide: width >= 700,
  };
}

/** What Pressable reports. Hover and focus come from a mouse or keyboard. */
export interface Touch { pressed: boolean; hovered?: boolean; focused?: boolean }

/** Smooth hover changes in a browser. Phones do not need it. */
export const ease = (Platform.OS === 'web'
  ? { transitionDuration: '160ms', transitionProperty: 'transform, background-color, border-color, box-shadow', outlineStyle: 'none' } : {}) as Pick<ViewStyle, 'opacity'>;
export const lift = (color: Palette, { pressed, hovered }: Touch): ViewStyle => ({
  boxShadow: hovered ? `0 0 0 4px ${color.glow}` : undefined, transform: [{ scale: pressed ? 0.98 : 1 }],
});
