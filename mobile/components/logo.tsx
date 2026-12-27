import Svg, { Path } from 'react-native-svg';

/** A woman standing safely in an open doorway. Only for pages behind the PIN: never the calculator or the Home screen. */
export function Logo({ height, color, label }: { height: number; color: string; label: string }) {
  return (
    <Svg width={(height * 84) / 94} height={height} viewBox="8 6 84 94" fill="none" accessibilityRole="image" accessibilityLabel={label}>
      <Path d="M20 88V48a30 30 0 0 1 60 0v40" stroke={color} strokeWidth={11} strokeLinecap="round" />
      <Path fillRule="evenodd" d="M50 33c-9.5 0-15 6.5-15 15.5V60c0 4-1 6.5-3 9 5 1.5 10 .5 12.5-2h11c2.5 2.5 7.5 3.5 12.5 2-2-2.5-3-5-3-9V48.5C65 39.5 59.5 33 50 33zM50 61.5c-5 0-8.5-4-8.5-9.5v-3c5.5-.3 10-2.5 12.5-6 1 3 2.7 5 4.5 6v3c0 5.5-3.5 9.5-8.5 9.5z" fill={color} />
      <Path d="M33.5 93.5V90a16.5 16.5 0 0 1 33 0v3.5z" fill={color} />
    </Svg>
  );
}
