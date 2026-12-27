export interface Place { latitude: number; longitude: number; accuracy: number | null; isLastKnown: boolean }

export const MISTAKE_SMS = 'MISTAKE. I pressed the emergency button by mistake. I do not need help now.';

/** Plain ASCII on purpose: it stays one short SMS and works on any phone. */
export function emergencySms(place: Place | null): string {
  if (!place) return 'EMERGENCY. I need help. My location is not available. Please call me.';
  const at = `${place.latitude.toFixed(5)},${place.longitude.toFixed(5)}`;
  return `EMERGENCY. I need help. ${place.isLastKnown ? 'Last known location' : 'My location'}: ${at} https://maps.google.com/?q=${at}`;
}
