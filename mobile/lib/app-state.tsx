import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, type Contact, type Language } from './api';
import { removeLeftovers, stopAll } from './audio';
import * as store from './store';
import { stringsFor, type Strings } from './strings';

export interface SavedCase { code: string; at: string }

interface AppValue {
  /** null until the phone's storage has been read */
  ready: boolean | null;
  language: Language;
  t: Strings;
  contacts: Contact[];
  cases: SavedCase[];
  unlocked: boolean;
  /** The PIN, in memory only while unlocked. New reports are locked with it. */
  pin: string | null;
  setLanguage: (language: Language) => void;
  completeSetup: (pin: string) => Promise<void>;
  tryUnlock: (pin: string) => Promise<boolean>;
  changePin: (pin: string) => Promise<void>;
  /** Exit: silence everything, forget the PIN, show the calculator. */
  lock: () => void;
  /** Runs a system permission prompt, which Android counts as leaving the app. */
  withoutLocking: <T>(task: () => Promise<T>) => Promise<T>;
  addCase: (code: string) => void;
  forgetCases: () => Promise<void>;
  syncContacts: () => Promise<void>;
}

const Context = createContext<AppValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState<boolean | null>(null);
  const [language, setLanguageState] = useState<Language>('am');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [cases, setCases] = useState<SavedCase[]>([]);
  const [pin, setPin] = useState<string | null>(null);
  const promptOpen = useRef(false);

  const syncContacts = useCallback(async () => {
    try {
      const fresh = await api.contacts();
      // An empty list is ignored, so a server mistake cannot wipe the numbers she needs offline.
      if (!fresh.length) return;
      setContacts(fresh);
      await store.write('contacts', fresh);
    } catch { /* offline: the saved numbers stay */ }
  }, []);

  useEffect(() => {
    void (async () => {
      const done = await store.isSetUp().catch(() => false);
      void removeLeftovers();
      if (done) {
        const [settings, savedContacts, savedCases] = await Promise.all([
          store.read<{ language: Language }>('settings', { language: 'am' }),
          store.read<Contact[]>('contacts', []),
          store.read<SavedCase[]>('cases', []),
        ]);
        setLanguageState(settings.language);
        setContacts(savedContacts);
        setCases(savedCases);
        void syncContacts();
      }
      setReady(done);
    })();
  }, [syncContacts]);

  const lock = useCallback(() => {
    void stopAll();
    setPin(null);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' && !promptOpen.current) lock();
      if (state === 'active' && ready) void syncContacts();
    });
    return () => subscription.remove();
  }, [lock, ready, syncContacts]);

  const withoutLocking = useCallback(async <T,>(task: () => Promise<T>): Promise<T> => {
    promptOpen.current = true;
    try { return await task(); } finally { promptOpen.current = false; }
  }, []);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    void store.write('settings', { language: next });
  }, []);

  const completeSetup = useCallback(async (next: string) => {
    await store.finishSetup(next);
    await store.write('settings', { language });
    setReady(true);
    void syncContacts();
  }, [language, syncContacts]);

  const tryUnlock = useCallback(async (attempt: string) => {
    if (!(await store.checkPin(attempt))) return false;
    setPin(attempt);
    return true;
  }, []);

  const changePin = useCallback(async (next: string) => {
    await store.savePin(next);
    setPin(next);
  }, []);

  const addCase = useCallback((code: string) => {
    setCases((old) => {
      const next = [{ code, at: new Date().toISOString() }, ...old.filter((c) => c.code !== code)].slice(0, 20);
      void store.write('cases', next);
      return next;
    });
  }, []);

  const forgetCases = useCallback(async () => { setCases([]); await store.erase('cases'); }, []);

  const value = useMemo<AppValue>(() => ({
    ready, language, t: stringsFor(language), contacts, cases, unlocked: pin !== null, pin, setLanguage,
    completeSetup, tryUnlock, changePin, lock, withoutLocking, addCase, forgetCases, syncContacts,
  }), [ready, language, contacts, cases, pin, setLanguage, completeSetup, tryUnlock, changePin, lock,
    withoutLocking, addCase, forgetCases, syncContacts]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp(): AppValue {
  const value = useContext(Context);
  if (!value) throw new Error('useApp needs AppProvider');
  return value;
}
