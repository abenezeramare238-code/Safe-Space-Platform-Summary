/** Writes the app's Amharic and English texts for the server, which translates them to Sidama. */
import { writeFileSync } from 'node:fs';
import { flatten, SOURCES } from '../lib/strings.ts';

const am = flatten(SOURCES.am);
const en = flatten(SOURCES.en);
const rows = Object.keys(en).map((key) => `  ${JSON.stringify({ key, am: am[key], en: en[key] })}`);
writeFileSync(new URL('../../backend/app/data/app_texts.json', import.meta.url), `[\n${rows.join(',\n')}\n]\n`);
console.log(`${rows.length} texts written`);
