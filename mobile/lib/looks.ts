import { requireOptionalNativeModule } from 'expo';
import looks from '../looks.json';
import type { Language } from './api';

/** The name and icon she chose for the app. The list itself is in looks.json. */
export interface Look { name: string; icon: string }

/** Each kind has its own names and icons, so that a camera never carries a calculator icon. */
export const KINDS = looks.kinds;
export type Kind = (typeof KINDS)[number];
export const kindOf = (look: Look): Kind => KINDS.find((k) => k.names.some((n) => n.id === look.name)) ?? KINDS[0];
export const lookFor = (kind: Kind, language: Language): Look => ({ name: nameIn(kind, language).id, icon: kind.icons[0].id });
/** Amharic names come last in each list. */
export const nameIn = (kind: Kind, language: Language) => (language === 'am' ? kind.names.at(-1)! : kind.names[0]);
export const DEFAULT_LOOK: Look = { name: KINDS[0].names[0].id, icon: KINDS[0].icons[0].id };

/** Shown above the display. It is always a calculator's name: "Camera" there would look strange. */
export const calculatorName = (look: Look) =>
  (KINDS[0].names.find((n) => n.id === look.name) ?? KINDS[0].names[0]).label;

const native = requireOptionalNativeModule<{ setLook: (id: string) => Promise<void> }>('Disguise');

/** False in Expo Go and on iPhone, where only the name inside the calculator can change. */
export const canChangeIcon = native !== null;

/** Some launchers close the app when its icon changes, so save everything before calling this. */
export async function applyLook(look: Look): Promise<void> {
  await native?.setLook(`${look.name}_${look.icon}`);
}
