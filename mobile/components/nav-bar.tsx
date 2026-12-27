import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import { Spot } from '@/components/guide';
import { useApp } from '@/lib/app-state';
import { ease, useTheme, type Touch } from '@/lib/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
const TABS = [
  ['/home', 'navHome', 'home-outline', 'home'], ['/advisor', 'navAdvisor', 'message-text-outline', 'message-text'],
  ['/contact', 'navContact', 'file-document-edit-outline', 'file-document-edit'], ['/my-case', 'navCase', 'folder-heart-outline', 'folder-heart'],
  ['/settings', 'navSettings', 'cog-outline', 'cog'],
] as const satisfies readonly (readonly [string, string, IconName, IconName])[];

/** The menu at the bottom, or on the left when a phone is on its side. Home always stays underneath, so Back works. */
export function NavBar({ rail }: { rail: boolean }) {
  const { t, settings } = useApp();
  // The admin can turn the advisor off.
  const tabs = TABS.filter(([href]) => href !== '/advisor' || settings.advisor_enabled);
  const { color, still } = useTheme();
  const path = usePathname();
  const [size, setSize] = useState(0);
  const at = useRef(new Animated.Value(0)).current;
  const index = Math.max(0, tabs.findIndex(([href]) => href === path));
  const step = size / tabs.length;
  const placed = useRef(false);

  useEffect(() => {
    if (!step) return;
    Animated.timing(at, { toValue: index * step, duration: still || !placed.current ? 0 : 220, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }).start();
    placed.current = true;
  }, [at, index, step, still]);

  function go(href: (typeof TABS)[number][0]) {
    if (href === path) return;
    if (href === '/home') router.dismissTo('/home');
    else if (path === '/home') router.push(href);
    else router.replace(href);
  }

  return (
    <View accessibilityRole="tablist" onLayout={(e) => setSize((rail ? e.nativeEvent.layout.height : e.nativeEvent.layout.width) - 14)}
      style={[{ backgroundColor: color.card, borderRadius: 24, borderWidth: 1, borderColor: color.line, padding: 6, boxShadow: `0 6px 24px ${color.glow}` },
        rail ? { width: 86, margin: 8, marginRight: 0 } : { flexDirection: 'row', width: '95%', maxWidth: 560, alignSelf: 'center', marginBottom: 8 }]}>
      {size > 0 && (
        <Animated.View style={[{ pointerEvents: 'none', position: 'absolute', left: 6, top: 6, borderRadius: 18, backgroundColor: color.foam },
          rail ? { right: 6, height: step, transform: [{ translateY: at }] } : { bottom: 6, width: step, transform: [{ translateX: at }] }]} />
      )}
      {tabs.map(([href, name, icon, iconOn], i) => {
        const on = i === index;
        const ink = on ? color.onFoam : color.soft;
        const tab = (
          <Pressable key={href} accessibilityRole="tab" accessibilityLabel={t[name]} accessibilityState={{ selected: on }} onPress={() => go(href)}
            style={({ pressed, hovered, focused }: Touch) => [{ flex: 1, minHeight: rail ? 44 : 58, borderRadius: 18, borderWidth: 2, alignItems: 'center', justifyContent: 'center', gap: 2 }, ease, {
              borderColor: focused ? color.brand : 'transparent', boxShadow: hovered && !on ? `0 0 0 3px ${color.glow}` : undefined,
              transform: [{ scale: pressed ? 0.95 : hovered ? 1.06 : 1 }],
            }]}>
            <MaterialCommunityIcons aria-hidden name={on ? iconOn : icon} size={rail ? 21 : 24} color={ink} />
            <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ fontSize: 13, lineHeight: 18, fontWeight: on ? '700' : '500', color: ink }}>{t[name]}</Text>
          </Pressable>
        );
        return href === '/settings' ? <Spot key={href} name="settings">{tab}</Spot> : tab;
      })}
    </View>
  );
}
