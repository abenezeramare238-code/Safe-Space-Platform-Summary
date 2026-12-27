import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, type AppSettings, type Center, type Contact, type Faq, type Language } from './api';
import { removeLeftovers, stopAll } from './audio';
import { askForSms, smsAllowed } from './auto-sms';
import type { Alert } from './emergency';
import { applyLook, DEFAULT_LOOK, type Look } from './looks';
import * as store from './store';
import { stringsFor, type Strings } from './strings';

interface Choices { language: Language; look: Look; autoSms: boolean }
interface Remote { settings: AppSettings; faqs: Faq[]; faqLanguage: Language | null; sidama?: Record<string, string> }

/** Used until the phone has been online once. */
const OFFLINE_START: Remote = {
  settings: { platform_name: 'Safe Space', tutorial_url: null, police_phone: '991', advisor_enabled: true, voice_enabled: true },
  faqs: [], faqLanguage: null,
};

/** `key` opens the report's text on the server. Emergency alerts and older reports have none. */
export interface SavedCase { code: string; at: string; key?: string }

interface AppValue {
  /** null until the phone's storage has been read */
  ready: boolean | null;
  language: Language;
  t: Strings;
  contacts: Contact[];
  /** One Stop Centers, kept by the admin and saved for use without internet */
  centers: Center[];
  cases: SavedCase[];
  /** The last emergency alert, while she can still say that it was a mistake */
  lastAlert: Alert | null;
  setLastAlert: (alert: Alert | null) => void;
  /** Set by the admin, saved for use without internet */
  settings: AppSettings;
  faqs: Faq[];
  look: Look;
  /** She wants it and the phone allows it */
  autoSms: boolean;
  /** She wants it, but the phone does not allow it yet */
  smsBlocked: boolean;
  unlocked: boolean;
  /** On: the app opens as a calculator. Off: it opens at once. On until she turns it off in Settings. */
  appLock: boolean;
  /** The PIN, in memory only while unlocked. New reports are locked with it. */
  pin: string | null;
  setLanguage: (language: Language) => void;
  setLook: (look: Look) => Promise<void>;
  /** Asks the phone for permission when turned on. Returns whether it is on now. */
  setAutoSms: (on: boolean) => Promise<boolean>;
  completeSetup: (pin: string) => Promise<void>;
  tryUnlock: (pin: string) => Promise<boolean>;
  changePin: (pin: string) => Promise<void>;
  /** Ask for the PIN before calling this. */
  setAppLock: (on: boolean) => Promise<void>;
  /** Exit: silence everything, forget the PIN, show the calculator. Also when App lock is off, until the app is opened afresh. */
  lock: () => void;
  /** Runs a system permission prompt, which Android counts as leaving the app. */
  withoutLocking: <T>(task: () => Promise<T>) => Promise<T>;
  addCase: (code: string, key?: string) => void;
  /** Saves the key of a report that had none. */
  keepKey: (code: string, key: string) => void;
  /** Removes one code from this phone. The caseworkers keep the report. */
  removeCase: (code: string) => void;
  forgetCases: () => Promise<void>;
  /** Fetches contacts, settings and questions. Does nothing when offline. */
  sync: () => Promise<void>;
}

const Context = createContext<AppValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState<boolean | null>(null);
  const [language, setLanguageState] = useState<Language>('am');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [centers, setCenters] = useState<Center[]>([]);
  const [lastAlert, setAlertState] = useState<Alert | null>(null);
  const [cases, setCases] = useState<SavedCase[]>([]);
  const [look, setLookState] = useState<Look>(DEFAULT_LOOK);
  const [autoSms, setAutoSmsState] = useState(false); // what she chose
  const [smsOpen, setSmsOpen] = useState(false); // what the phone allows, which can change in its settings
  const [remote, setRemote] = useState<Remote>(OFFLINE_START);
  const [pin, setPin] = useState<string | null>(null);
  const [appLock, setAppLockState] = useState(true);
  const promptOpen = useRef(false);

  const sync = useCallback(async () => {
    const [contactList, settings, faqs, sidama, centerList] = await Promise.all([
      api.contacts().catch(() => null), api.settings().catch(() => null), api.faqs(language).catch(() => null),
      language === 'sid' ? api.sidama().catch(() => null) : null,
      api.centers().catch(() => null),
    ]);
    // An empty list is ignored, so a server mistake cannot wipe the numbers she needs offline.
    if (contactList?.length) {
      setContacts(contactList);
      void store.write('contacts', contactList).catch(() => undefined);
    }
    if (centerList) {
      setCenters(centerList);
      void store.write('centers', centerList).catch(() => undefined);
    }
    if (settings || faqs || sidama) {
      setRemote((old) => {
        const next: Remote = {
          settings: settings ?? old.settings, faqs: faqs ?? old.faqs, faqLanguage: faqs ? language : old.faqLanguage,
          sidama: sidama && Object.keys(sidama).length ? sidama : old.sidama,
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
        const [choices, savedContacts, savedCases, savedRemote, savedCenters, savedAlert, kept] = await Promise.all([
          store.read<Partial<Choices>>('settings', {}),
          store.read<Contact[]>('contacts', []),
          store.read<SavedCase[]>('cases', []),
          store.read<Remote>('remote', OFFLINE_START),
          store.read<Center[]>('centers', []),
          store.read<Alert | null>('alert', null),
          store.keptPin(),
        ]);
        setLanguageState(choices.language ?? 'am');
        setLookState(choices.look ?? DEFAULT_LOOK);
        setAutoSmsState(choices.autoSms ?? false);
        setRemote(savedRemote);
        setContacts(savedContacts);
        setCases(savedCases);
        setCenters(savedCenters);
        setAlertState(savedAlert);
        setAppLockState(kept === null);
        setPin(kept);
      }
      setReady(done);
    })();
  }, []);

  useEffect(() => { void smsAllowed().then(setSmsOpen); }, []);

  // Also before set-up, so that the first pages can already be in Sidama. Nothing is saved until then.
  useEffect(() => { if (ready !== null) void sync(); }, [ready, sync]);

  const lock = useCallback(() => {
    void stopAll();
    setPin(null);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background' && !promptOpen.current) { if (appLock) lock(); else void stopAll(); }
      if (state === 'active' && ready) void sync();
      if (state === 'active') void smsAllowed().then(setSmsOpen);
    });
    return () => subscription.remove();
  }, [appLock, lock, ready, sync]);

  const withoutLocking = useCallback(async <T,>(task: () => Promise<T>): Promise<T> => {
    promptOpen.current = true;
    try { return await task(); } finally { promptOpen.current = false; }
  }, []);

  const setLanguage = useCallback((next: Language) => {
    setLanguageState(next);
    void store.write('settings', { language: next, look, autoSms });
  }, [look, autoSms]);

  const setLook = useCallback(async (next: Look) => {
    setLookState(next);
    if (!ready) return; // During first set-up it is applied at the end.
    await store.write('settings', { language, look: next, autoSms });
    await applyLook(next);
  }, [language, ready, autoSms]);

  const completeSetup = useCallback(async (next: string) => {
    await store.finishSetup(next);
    await store.write('settings', { language, look, autoSms });
    setReady(true);
    await applyLook(look).catch(() => undefined);
  }, [language, look, autoSms]);

  const tryUnlock = useCallback(async (attempt: string) => {
    if (!(await store.checkPin(attempt))) return false;
    setPin(attempt);
    return true;
  }, []);

  const changePin = useCallback(async (next: string) => {
    await store.savePin(next);
    if (!appLock) await store.keepPin(next);
    setPin(next);
  }, [appLock]);

  const setAppLock = useCallback(async (on: boolean) => {
    if (!on && pin === null) return;
    await store.keepPin(on ? null : pin);
    setAppLockState(on);
  }, [pin]);

  const setAutoSms = useCallback(async (on: boolean) => {
    const open = on && (await withoutLocking(askForSms));
    // Her choice is kept when the phone says no: it starts to work once she allows it in the phone's settings.
    setAutoSmsState(on);
    setSmsOpen(open);
    if (ready) await store.write('settings', { language, look, autoSms: on });
    return open;
  }, [language, look, ready, withoutLocking]);

  const setLastAlert = useCallback((alert: Alert | null) => {
    setAlertState(alert);
    void (alert ? store.write('alert', alert) : store.erase('alert')).catch(() => undefined);
  }, []);

  const addCase = useCallback((code: string, key?: string) => {
    setCases((old) => {
      const next = [{ code, at: new Date().toISOString(), key }, ...old.filter((c) => c.code !== code)].slice(0, 20);
      void store.write('cases', next);
      return next;
    });
  }, []);

  const keepKey = useCallback((code: string, key: string) => {
    setCases((old) => {
      const next = old.map((c) => (c.code === code ? { ...c, key } : c));
      void store.write('cases', next);
      return next;
    });
  }, []);

  const removeCase = useCallback((code: string) => {
    setCases((old) => {
      const next = old.filter((c) => c.code !== code);
      void store.write('cases', next);
      return next;
    });
  }, []);

  const forgetCases = useCallback(async () => { setCases([]); setLastAlert(null); await store.erase('cases'); }, [setLastAlert]);

  const value = useMemo<AppValue>(() => ({
    ready, language, t: stringsFor(language, remote.sidama), contacts, centers, cases, lastAlert, setLastAlert, settings: remote.settings,
    // Never show questions in a language she has just switched away from.
    faqs: remote.faqLanguage === language ? remote.faqs : [], look, autoSms: autoSms && smsOpen, smsBlocked: autoSms && !smsOpen, unlocked: pin !== null, pin, appLock, setAppLock, setLanguage, setLook, setAutoSms,
    completeSetup, tryUnlock, changePin, lock, withoutLocking, addCase, keepKey, removeCase, forgetCases, sync,
  }), [ready, language, contacts, centers, cases, lastAlert, setLastAlert, remote, look, autoSms, smsOpen, pin, appLock, setAppLock, setLanguage, setLook, setAutoSms, completeSetup, tryUnlock, changePin, lock,
    withoutLocking, addCase, keepKey, removeCase, forgetCases, sync]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useApp(): AppValue {
  const value = useContext(Context);
  if (!value) throw new Error('useApp needs AppProvider');
  return value;
}
