import { requireOptionalNativeModule } from 'expo';
import looks from '../looks.json';

/** The name and icon she chose for the app. The list itself is in looks.json. */
export interface Look { name: string; icon: string }

export const NAMES = looks.names;
export const ICONS = looks.icons;
export const DEFAULT_LOOK: Look = { name: NAMES[0].id, icon: ICONS[0].id };
export const labelOf = (look: Look) => (NAMES.find((n) => n.id === look.name) ?? NAMES[0]).label;

const native = requireOptionalNativeModule<{ setLook: (id: string) => Promise<void> }>('Disguise');

/** False in Expo Go and on iPhone, where only the name inside the calculator can change. */
export const canChangeIcon = native !== null;

/** Some launchers close the app when its icon changes, so save everything before calling this. */
export async function applyLook(look: Look): Promise<void> {
  await native?.setLook(`${look.name}_${look.icon}`);
}
