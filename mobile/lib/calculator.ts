/** An ordinary four-function calculator with operator precedence. Pure, so it is easy to test. */

export type Operator = '+' | '−' | '×' | '÷';
export type Key = `${number}` | '.' | Operator | '=' | 'AC' | '⌫' | '%' | '±';

export interface CalcState {
  /** Finished numbers and operators, for example ['12', '+', '3', '×'] */
  tokens: string[];
  /** The number being typed, or the last answer */
  entry: string;
  /** True when `entry` is an answer, so the next digit starts a new number */
  answered: boolean;
  /** Digits pressed since the last other key, with leading zeros kept */
  typed: string;
}

export const EMPTY: CalcState = { tokens: [], entry: '0', answered: false, typed: '' };
const MAX_DIGITS = 15;
const isOperator = (key: string): key is Operator => ['+', '−', '×', '÷'].includes(key);

function toText(value: number): string {
  if (!Number.isFinite(value)) return 'Error';
  return String(Number(value.toPrecision(12)));
}

function evaluate(tokens: string[]): number {
  const values = [Number(tokens[0])];
  const waiting: string[] = [];
  for (let i = 1; i < tokens.length; i += 2) {
    const right = Number(tokens[i + 1]);
    if (tokens[i] === '×') values.push(values.pop()! * right);
    else if (tokens[i] === '÷') values.push(right === 0 ? NaN : values.pop()! / right);
    else { waiting.push(tokens[i]); values.push(right); }
  }
  return values.reduce((sum, v, i) => (waiting[i - 1] === '−' ? sum - v : sum + v));
}

export function press(state: CalcState, key: Key): CalcState {
  if (key === 'AC') return EMPTY;
  const s = state.entry === 'Error' ? EMPTY : state;
  if (/^\d$/.test(key)) {
    const fresh = s.answered || s.entry === '';
    if (!fresh && s.entry.replace(/\D/g, '').length >= MAX_DIGITS) return s;
    const entry = fresh || s.entry === '0' ? key : s.entry === '-0' ? `-${key}` : s.entry + key;
    return { ...s, tokens: s.tokens, entry, answered: false, typed: s.typed + key };
  }
  if (key === '⌫') {
    if (s.answered) return EMPTY;
    const entry = s.entry.slice(0, -1);
    return { ...s, entry: entry === '' || entry === '-' ? '0' : entry, typed: s.typed.slice(0, -1) };
  }
  if (key === '.') {
    if (s.answered || s.entry === '') return { ...s, entry: '0.', answered: false, typed: '' };
    return s.entry.includes('.') ? s : { ...s, entry: `${s.entry}.`, typed: '' };
  }
  if (isOperator(key)) {
    if (s.entry === '') return { ...s, tokens: [...s.tokens.slice(0, -1), key], typed: '' };
    return { tokens: [...s.tokens, toText(Number(s.entry)), key], entry: '', answered: false, typed: '' };
  }
  if (key === '%') return s.entry === '' ? s : { ...s, entry: toText(Number(s.entry) / 100), typed: '' };
  if (key === '±') {
    if (s.entry === '' || s.entry === '0') return s;
    return { ...s, entry: s.entry.startsWith('-') ? s.entry.slice(1) : `-${s.entry}`, typed: '' };
  }
  const all = s.entry === '' ? s.tokens.slice(0, -1) : [...s.tokens, s.entry];
  return { tokens: [], entry: toText(evaluate(all)), answered: true, typed: '' };
}

/** Six digits typed on their own, which "=" may treat as a PIN. Otherwise null. */
export function possiblePin(state: CalcState): string | null {
  return state.tokens.length === 0 && !state.answered && /^\d{6}$/.test(state.typed) &&
    Number(state.entry) === Number(state.typed) ? state.typed : null;
}

export function format(text: string): string {
  if (!/^-?\d/.test(text) || text.includes('e')) return text;
  const [whole, decimals] = text.split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decimals === undefined ? grouped : `${grouped}.${decimals}`;
}

export const history = (state: CalcState) => state.tokens.map(format).join(' ');
