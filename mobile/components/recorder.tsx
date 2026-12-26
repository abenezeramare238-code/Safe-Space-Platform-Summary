import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/ui';
import { useApp } from '@/lib/app-state';
import { ease, lift, themed, useTheme, type Touch } from '@/lib/theme';

const BARS = [0.45, 0.8, 0.6, 1, 0.7, 0.9, 0.5];
const native = Platform.OS !== 'web';

/** Moving bars while the microphone is on. They stand still when paused, or when she asked her phone for less motion. */
function Bars({ moving }: { moving: boolean }) {
  const { color, still } = useTheme();
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!moving || still) { beat.setValue(0); return; }
    const loop = Animated.loop(Animated.timing(beat, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [beat, moving, still]);
  return (
    <View aria-hidden style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 34 }}>
      {BARS.map((size, i) => {
        const [low, high] = i % 2 ? [size, 0.25] : [0.25, size];
        return (
          <Animated.View key={i} style={{ width: 5, height: 34, borderRadius: 3, backgroundColor: moving ? color.brand : color.control,
            transform: [{ scaleY: beat.interpolate({ inputRange: [0, 0.25 + i * 0.07, 1], outputRange: [low, high, low] }) }] }} />
        );
      })}
    </View>
  );
}

export function Recorder({ paused, seconds, onPause, onSend }: { paused: boolean; seconds: number; onPause: () => void; onSend: () => void }) {
  const { t } = useApp();
  const styles = useStyles();
  const { color } = useTheme();
  const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={paused ? t.resume : t.pause} onPress={onPause}
        style={(touch: Touch) => [styles.round, ease, { backgroundColor: color.foam }, lift(color, touch)]}>
        <Icon name={paused ? 'microphone' : 'pause'} size={28} color={color.onFoam} />
      </Pressable>
      <View style={styles.middle}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Bars moving={!paused} />
          <Text style={styles.time}>{time}</Text>
        </View>
        <Text accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit style={styles.label}>{paused ? t.paused : t.listening}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={t.sendVoice} onPress={onSend}
        style={(touch: Touch) => [styles.round, ease, { backgroundColor: color.brand }, lift(color, touch)]}>
        <Icon name="send" size={26} color={color.onBrand} />
      </Pressable>
    </View>
  );
}

const useStyles = themed((color) => ({
  round: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  time: { fontSize: 19, fontWeight: '700', color: color.text, fontVariant: ['tabular-nums'] },
  label: { fontSize: 15, lineHeight: 21, color: color.soft },
}));
