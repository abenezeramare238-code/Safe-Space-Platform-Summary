import * as Crypto from 'expo-crypto';

/** Lets this phone, and nobody else, open a report again. */
export const newOwnerKey = () => Array.from(Crypto.getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
