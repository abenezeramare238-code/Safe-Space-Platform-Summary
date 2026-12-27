import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import * as SMS from 'expo-sms';
import { Linking, Platform } from 'react-native';
import { api, ApiError, type Contact } from './api';
import { autoSend } from './auto-sms';
import { emergencySms, MISTAKE_SMS, type Place } from './sms';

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

/** What happened to an alert. It is kept for a while, so that she can still say that it was a mistake. */
export interface Alert {
  /** Known only to this phone and the server */
  ref: string;
  at: string;
  /** The dashboards got it */
  online: boolean;
  /** `opened`: the messages app was opened, and only she can press Send. `none`: no SMS is possible. */
  sms: 'sent' | 'opened' | 'none';
}

const smsNumbers = (contacts: Contact[]) => contacts.filter((c) => c.is_emergency_sms && c.phone).map((c) => c.phone!);

/** Opens the messages app with the text ready. False when this phone cannot, or no number has been saved yet. */
export async function openSms(contacts: Contact[], text: string): Promise<boolean> {
  const numbers = smsNumbers(contacts);
  if (!numbers.length) return false;
  try {
    if (await SMS.isAvailableAsync()) await SMS.sendSMSAsync(numbers, text);
    else await Linking.openURL(`sms:${numbers.join(',')}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(text)}`);
    return true;
  } catch {
    return false;
  }
}

export async function smsByItself(contacts: Contact[], text: string): Promise<boolean> {
  const numbers = smsNumbers(contacts);
  return numbers.length > 0 && autoSend(numbers, text);
}

async function alertDashboards(place: Place | null, pin: string | null, client_ref: string): Promise<string | null> {
  const network = await Network.getNetworkStateAsync().catch(() => null);
  if (network?.isConnected === false) return null;
  const body = {
    latitude: place?.latitude, longitude: place?.longitude, accuracy_m: place?.accuracy ?? undefined,
    is_last_known: place?.isLastKnown ?? false, pin: pin ?? undefined, client_ref,
  };
  // A second try is safe: the server treats the same client_ref as the same alert.
  for (let attempt = 0; attempt < 2; attempt++) {
    try { return (await api.emergency(body)).case_code; } catch { /* one more try; the SMS does not wait for this */ }
  }
  return null;
}

/** The alert goes to the dashboards and, if she allowed it, by SMS at the same moment, with or without internet. */
export async function sendEmergency(contacts: Contact[], pin: string | null, automatic: boolean): Promise<{ alert: Alert; caseCode: string | null; text: string }> {
  const ref = Crypto.randomUUID();
  const place = await findPlace();
  const text = emergencySms(place);
  const [caseCode, sent] = await Promise.all([alertDashboards(place, pin, ref), automatic && smsByItself(contacts, text)]);
  return { alert: { ref, at: new Date().toISOString(), online: caseCode !== null, sms: sent ? 'sent' : 'none' }, caseCode, text };
}

/** True when everyone who got the alert was told, as far as the phone can know. */
export async function tellMistake(alert: Alert, contacts: Contact[]): Promise<boolean> {
  const byServer = async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      try { await api.mistake(alert.ref); return true; } catch (e) {
        if (e instanceof ApiError && e.status === 404) return true; // it never arrived there
      }
    }
    return false;
  };
  const [server, sms] = await Promise.all([byServer(), alert.sms === 'sent' ? smsByItself(contacts, MISTAKE_SMS) : false]);
  // An alert that went only by SMS is taken back by SMS.
  return server || (!alert.online && sms);
}
