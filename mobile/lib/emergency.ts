import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import * as SMS from 'expo-sms';
import { Linking, Platform } from 'react-native';
import { api, type Contact } from './api';
import { autoSend } from './auto-sms';
import { emergencySms, type Place } from './sms';

const within = <T>(promise: Promise<T>, ms: number): Promise<T | null> =>
  Promise.race([promise.catch(() => null), new Promise<null>((done) => setTimeout(() => done(null), ms))]);

/** Uses the permission from first launch. It never asks again: without it the alert goes out with no place. */
export async function findPlace(): Promise<Place | null> {
  try {
    const { granted } = await Location.getForegroundPermissionsAsync();
    if (!granted) return null;
    const now = await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), 7000);
    const found = now ?? (await within(Location.getLastKnownPositionAsync(), 2000));
    return found && {
      latitude: found.coords.latitude, longitude: found.coords.longitude,
      accuracy: found.coords.accuracy, isLastKnown: !now,
    };
  } catch {
    return null;
  }
}

export type Outcome =
  | { kind: 'sent'; caseCode: string }
  /** The phone sent the SMS by itself. */
  | { kind: 'smsSent' }
  /** The message app was opened; only she can press Send. */
  | { kind: 'sms' }
  /** No SMS is possible on this phone, or no number has been saved yet. */
  | { kind: 'call' };

const smsNumbers = (contacts: Contact[]) => contacts.filter((c) => c.is_emergency_sms && c.phone).map((c) => c.phone!);

export async function openSms(contacts: Contact[], place: Place | null): Promise<Outcome> {
  const numbers = smsNumbers(contacts);
  if (!numbers.length) return { kind: 'call' };
  const text = emergencySms(place);
  try {
    if (await SMS.isAvailableAsync()) await SMS.sendSMSAsync(numbers, text);
    else await Linking.openURL(`sms:${numbers.join(',')}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(text)}`);
    return { kind: 'sms' };
  } catch {
    return { kind: 'call' };
  }
}

/** By itself if she allowed it and it works, otherwise with the messages app. */
export async function sendSms(contacts: Contact[], place: Place | null, automatic: boolean): Promise<Outcome> {
  const numbers = smsNumbers(contacts);
  if (automatic && numbers.length && (await autoSend(numbers, emergencySms(place)))) return { kind: 'smsSent' };
  return openSms(contacts, place);
}

export async function sendEmergency(contacts: Contact[], pin: string | null, automatic: boolean): Promise<Outcome> {
  const client_ref = Crypto.randomUUID();
  const [place, network] = await Promise.all([findPlace(), Network.getNetworkStateAsync().catch(() => null)]);
  if (network?.isConnected !== false) {
    const body = {
      latitude: place?.latitude, longitude: place?.longitude, accuracy_m: place?.accuracy ?? undefined,
      is_last_known: place?.isLastKnown ?? false, pin: pin ?? undefined, client_ref,
    };
    // A second try is safe: the server treats the same client_ref as the same alert.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return { kind: 'sent', caseCode: (await api.emergency(body)).case_code };
      } catch { /* fall through to the next try, then to SMS */ }
    }
  }
  return sendSms(contacts, place, automatic);
}
