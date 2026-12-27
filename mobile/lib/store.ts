/**
 * Everything the app keeps on the phone.
 *
 * SecureStore (Keychain / Keystore) holds the PIN hash, one random key and, only while App lock is off, the PIN.
 * All other data goes into files encrypted with that key (XChaCha20-Poly1305).
 * Names are neutral, because file names can be seen on a rooted phone.
 */
import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import { fromBase64, toBase64 } from './bytes';

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};
const DIR = `${FileSystem.documentDirectory}d/`;
/**
 * Kept in a file because the iOS Keychain survives uninstalling. If the file is gone
 * but a PIN is still in the Keychain, the app was reinstalled and starts clean.
 */
const MARKER = `${DIR}m`;
const FILES = { chat: 'a', contacts: 'b', cases: 'c', settings: 'e', remote: 'f', appearance: 'g', guided: 'h', alert: 'i', centers: 'j' } as const;
export type Sealed = keyof typeof FILES;

// A six-digit PIN has only a million values, so the real protection is that this
// hash never leaves SecureStore. More rounds would make "=" visibly slow.
const ROUNDS = 1000;

const hashPin = (pin: string, salt: Uint8Array) =>
  toBase64(pbkdf2(sha256, utf8ToBytes(pin), salt, { c: ROUNDS, dkLen: 32 }));

export async function savePin(pin: string): Promise<void> {
  const salt = Crypto.getRandomBytes(16);
  await SecureStore.setItemAsync('k0', `${toBase64(salt)}.${hashPin(pin, salt)}`, OPTIONS);
}

export async function checkPin(pin: string): Promise<boolean> {
  const saved = await SecureStore.getItemAsync('k0', OPTIONS).catch(() => null);
  if (!saved) return false;
  const [salt, hash] = saved.split('.');
  return hashPin(pin, fromBase64(salt)) === hash;
}

/**
 * While App lock is off, nobody types the PIN when the app opens, but reports still need it.
 * So it is kept here. Its presence is also what says that the lock is off: if it cannot be read, the app is locked.
 */
export async function keepPin(pin: string | null): Promise<void> {
  if (pin === null) await SecureStore.deleteItemAsync('k2', OPTIONS);
  else await SecureStore.setItemAsync('k2', pin, OPTIONS);
}

/** The kept PIN, or null while App lock is on. */
export async function keptPin(): Promise<string | null> {
  const kept = await SecureStore.getItemAsync('k2', OPTIONS).catch(() => null);
  return kept && (await checkPin(kept)) ? kept : null;
}

/** True when a PIN exists. Otherwise anything left by an earlier install is erased. */
export async function isSetUp(): Promise<boolean> {
  const [marker, saved] = await Promise.all([
    FileSystem.getInfoAsync(MARKER),
    SecureStore.getItemAsync('k0', OPTIONS).catch(() => null),
  ]);
  if (marker.exists && saved) return true;
  await SecureStore.deleteItemAsync('k0', OPTIONS).catch(() => undefined);
  await SecureStore.deleteItemAsync('k1', OPTIONS).catch(() => undefined);
  await SecureStore.deleteItemAsync('k2', OPTIONS).catch(() => undefined);
  await FileSystem.deleteAsync(DIR, { idempotent: true });
  return false;
}

export async function finishSetup(pin: string): Promise<void> {
  await FileSystem.makeDirectoryAsync(DIR, { intermediates: true });
  await SecureStore.setItemAsync('k1', toBase64(Crypto.getRandomBytes(32)), OPTIONS);
  await savePin(pin);
  await FileSystem.writeAsStringAsync(MARKER, '1');
}

async function key(): Promise<Uint8Array | null> {
  const saved = await SecureStore.getItemAsync('k1', OPTIONS);
  return saved ? fromBase64(saved) : null;
}

export async function read<T>(name: Sealed, fallback: T): Promise<T> {
  try {
    const secret = await key();
    if (!secret) return fallback;
    const bytes = fromBase64(await FileSystem.readAsStringAsync(DIR + FILES[name]));
    const plain = xchacha20poly1305(secret, bytes.subarray(0, 24)).decrypt(bytes.subarray(24));
    return JSON.parse(bytesToUtf8(plain)) as T;
  } catch {
    return fallback; // Not written yet, or unreadable
  }
}

// Writes run one after another, so a slow early save cannot replace a later one.
let queue: Promise<unknown> = Promise.resolve();

export function write(name: Sealed, value: unknown): Promise<void> {
  const next = queue.then(async () => {
    const secret = await key();
    if (!secret) return;
    const nonce = Crypto.getRandomBytes(24);
    const sealed = xchacha20poly1305(secret, nonce).encrypt(utf8ToBytes(JSON.stringify(value)));
    const all = new Uint8Array(24 + sealed.length);
    all.set(nonce);
    all.set(sealed, 24);
    await FileSystem.writeAsStringAsync(DIR + FILES[name], toBase64(all));
  });
  queue = next.catch(() => undefined);
  return next;
}

export function erase(name: Sealed): Promise<void> {
  const next = queue.then(() => FileSystem.deleteAsync(DIR + FILES[name], { idempotent: true }));
  queue = next.catch(() => undefined);
  return next;
}
