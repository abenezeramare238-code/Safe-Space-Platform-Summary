import type { Language, Turn } from './api';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: Language;
  /** The text the model works with (Amharic for Sidama chats). Missing on built-in answers. */
  modelText?: string;
  /** Titles of the checked entries that the answer rests on */
  sources?: string[];
  offerReport?: boolean;
  danger?: boolean;
  /** She may need treatment or counselling */
  centers?: boolean;
  /** The answer could not be put into her language, so it is Amharic */
  untranslated?: boolean;
}

export const MAX_SAVED = 200;

/** Recent turns for the model, oldest first, starting with something she said. */
export function toHistory(messages: Message[], count: number): Turn[] {
  const turns = messages.filter((m) => m.modelText).slice(-count).map((m) => ({ role: m.role, content: m.modelText!.slice(0, 6000) }));
  const start = turns.findIndex((t) => t.role === 'user');
  return start < 0 ? [] : turns.slice(start);
}
