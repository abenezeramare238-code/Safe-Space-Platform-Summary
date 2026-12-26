/**
 * BROWSER PREVIEW ONLY, for looking at the design with `npm run web`. Never used on a phone.
 * Nothing here is encrypted, so use made-up data. Voice works in the preview; SMS and the icon do not. Phones use store.ts.
 */
import type { Sealed } from './store';

export type { Sealed };
const at = (name: string) => `preview.${name}`;

export async function savePin(pin: string): Promise<void> { localStorage.setItem(at('pin'), pin); }
export async function checkPin(pin: string): Promise<boolean> { return localStorage.getItem(at('pin')) === pin; }
export async function isSetUp(): Promise<boolean> { return localStorage.getItem(at('pin')) !== null; }
export const finishSetup = savePin;
export async function read<T>(name: Sealed, fallback: T): Promise<T> {
  try { return JSON.parse(localStorage.getItem(at(name)) ?? 'null') ?? fallback; } catch { return fallback; }
}
export async function write(name: Sealed, value: unknown): Promise<void> { localStorage.setItem(at(name), JSON.stringify(value)); }
export async function erase(name: Sealed): Promise<void> { localStorage.removeItem(at(name)); }
