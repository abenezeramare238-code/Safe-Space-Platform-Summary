import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid } from 'react-native';

const native = requireOptionalNativeModule<{ send: (numbers: string[], text: string) => Promise<number> }>('AutoSms');

/** Only in the installed Android app. Expo Go has no permission for it, and iPhone never allows it. */
export const canAutoSms = native !== null;

export const smsAllowed = async () =>
  canAutoSms && PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.SEND_SMS).catch(() => false);

export async function askForSms(): Promise<boolean> {
  if (!canAutoSms) return false;
  const answer = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.SEND_SMS).catch(() => null);
  return answer === PermissionsAndroid.RESULTS.GRANTED;
}

/** True when the network took the message for at least one number. */
export async function autoSend(numbers: string[], text: string): Promise<boolean> {
  if (!native || !(await smsAllowed())) return false;
  return (await native.send(numbers.map((n) => n.replace(/[^+\d]/g, '')), text).catch(() => 0)) > 0;
}
