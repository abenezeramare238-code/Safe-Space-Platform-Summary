import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, type AppSettings, type Contact, type Faq, type Language } from './api';
import { removeLeftovers, stopAll } from './audio';
import { applyLook, DEFAULT_LOOK, type Look } from './looks';
import * as store from './store';
import { stringsFor, type Strings } from './strings';

interface Choices { language: Language; look: Look }
interface Remote { settings: AppSettings; faqs: Faq[]; faqLanguage: Language | null }

/** Used until the phone has been online once. */
const OFFLINE_START: Remote = {
  settings: { platform_name: 'Safe Space', tutorial_url: null, police_phone: '991', advisor_enabled: true, voice_enabled: true },
  faqs: [], faqLanguage: null,
};

export interface SavedCase { code: string; at: string }

interface AppValue {
  /** null until the phone's storage has been read */
  ready: boolean | null;
  language: Language;
  t: Strings;
  contacts: Contact[];
  cases: SavedCase[];
  /** Set by the admin, saved for use without internet */
  settings: AppSettings;
  faqs: Faq[];
  look: Look;
  unlocked: boolean;
  /** The PIN, in memory only while unlocked. New reports are locked with it. */
  pin: string | null;
  setLanguage: (language: Language) => void;
  setLook: (look: Look) => Promise<void>;
  completeSetup: (pin: string) => Promise<void>;
  tryUnlock: (pin: string) => Promise<boolean>;
  changePin: (pin: string) => Promise<void>;
  /** Exit: silence everything, forget the PIN, show the calculator. */
  lock: () => void;
  /** Runs a system permission prompt, which Android counts as leaving the app. */
  withoutLocking: <T>(task: () => Promise<T>) => Promise<T>;
  addCase: (code: string) => void;
  forgetCases: () => Promise<void>;
  /** Fetches contacts, settings and questions. Does nothing when offline. */
  sync: () => Promise<void>;
}

const Context = createContext<AppValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState<boolean | null>(null);
  const [language, setLanguageState] = useState<Language>('am');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [cases, setCases] = useState<SavedCase[]>([]);
  const [look, setLookState] = useState<Look>(DEFAULT_LOOK);
  const [remote, setRemote] = useState<Remote>(OFFLINE_START);
  const [pin, setPin] = useState<string | null>(null);
  const promptOpen = useRef(false);

  const sync = useCallback(async () => {
    const [contactList, settings, faqs] = await Promise.all([
      api.contacts().catch(() => null), api.settings().catch(() => null), api.faqs(language).catch(() => null),
    ]);
    // An empty list is ignored, so a server mistake cannot wipe the numbers she needs offline.
    if (contactList?.length) {
      setContacts(contactList);
      void store.write('contacts', contactList).catch(() => undefined);
    }
    if (settings || faqs) {
      setRemote((old) => {
        const next: Remote = {
          settings: settings ?? old.settings, faqs: faqs ?? old.faqs, faqLanguage: faqs ? language : old.faqLanguage,
        };
        void store.write('remote', next).catch(() => undefined);
        return next;
      });
    }
  }, [language]);

  useEffect(() => {
    void (async () => {
      const done = await store.isSetUp().catch(() => false);
      void removeLeftovers();
      if (done) {
        const [choices, savedContacts, savedCases, savedRemote] = await Promise.all([
          store.read<Partial<Choices>>('settings', {}),
          store.read<Contact[]>('contacts', []),
          store.read<SavedCase[]>('cases', []),
          store.read<Remote>('remote', OFFLINE_START),
        ]);
        setLanguageState(choices.language ?? 'am');
        setLookState(choices.look ?? DEFAULT_LOOK);
        setRemote(savedRemote);
        setContacts(savedContacts);
        setCases(savedCases);
      }
      setReady(done);
    })();
  }, []);

  // Runs once the app is set up, and again when she changes the language.
  useEffect(() => { if (ready) void sync(); }, [ready, sync]);

  const lock = useCallback(() => {
    void stopAll();
    setPin(null);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' && !promptOpen.current) lock();
      if (state === 'active' && ready) void sync();
    });
    return () => subscription.remove();
  }, [lock, ready, sync]);

  const withoutLocking = useCallback(async <T,>(task: () => Promise<T>): Promise<T> => {
    promptOpen.current = true;
    try { return await task(); } finally { promptOpen.current = false; }
  }, []);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    void store.write('settings', { language: next, look });
  }, [look]);

  const setLook = useCallback(async (next: Look) => {
    setLookState(next);
    if (!ready) return; // During first set-up it is applied at the end.
    await store.write('settings', { language, look: next });
    await applyLook(next);
  }, [language, ready]);

  const completeSetup = useCallback(async (next: string) => {
    await store.finishSetup(next);
    await store.write('settings', { language, look });
    setReady(true);
    await applyLook(look).catch(() => undefined);
  }, [language, look]);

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
    ready, language, t: stringsFor(language), contacts, cases, settings: remote.settings,
    // Never show questions in a language she has just switched away from.
    faqs: remote.faqLanguage === language ? remote.faqs : [], look, unlocked: pin !== null, pin, setLanguage, setLook,
    completeSetup, tryUnlock, changePin, lock, withoutLocking, addCase, forgetCases, sync,
  }), [ready, language, contacts, cases, remote, look, pin, setLanguage, setLook, completeSetup, tryUnlock, changePin, lock,
    withoutLocking, addCase, forgetCases, sync]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp(): AppValue {
  const value = useContext(Context);
  if (!value) throw new Error('useApp needs AppProvider');
  return value;
}
