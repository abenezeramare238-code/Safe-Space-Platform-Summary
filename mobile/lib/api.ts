import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

export type Language = 'am' | 'sid' | 'en';
export type Status = 'New' | 'Accepted' | 'In progress' | 'Referred' | 'Closed';

export interface Contact {
  id: string; label: string; phone: string | null; telegram: string | null; is_emergency_sms: boolean;
}
/** A One Stop Center: treatment, counselling, police and legal help in one place. */
export interface Center {
  id: string; name: string; name_am: string | null; address: string; address_am: string | null;
  phone: string | null; note: string | null; note_am: string | null; latitude: number | null; longitude: number | null;
}
export interface Faq { id: string; language: Language; question: string; answer: string }
export interface Turn { role: 'user' | 'assistant'; content: string }
export interface ChatReply {
  reply: string; reply_language: Language; model_user_text: string; model_reply_text: string;
  show_emergency: boolean; offer_report: boolean; show_centers: boolean; sources: string[];
}
export interface AppSettings {
  platform_name: string; tutorial_url: string | null; police_phone: string | null;
  advisor_enabled: boolean; voice_enabled: boolean;
}
/** What she said, the language it was in, and the same recording heard as the other languages. */
export interface Heard { text: string; language: Language; others: Partial<Record<Language, string>> }
export interface Draft { explanation: string; summary: string; reply_language: Language }
export interface CaseStatus { case_code: string; status: Status; created_at: string; updated_at: string }
export interface ReportText {
  details: string; name: string | null; address: string; phone: string; contact_note: string | null;
}
export interface ReportBody extends ReportText { pin: string; language: Language; client_ref: string; owner_key: string }
/** Her own report, opened with the key that only this phone has. */
export interface OwnReport extends CaseStatus, Omit<ReportText, 'details' | 'address' | 'phone'> {
  details: string | null; address: string | null; phone: string | null; can_edit: boolean;
}

/** During development the backend runs on the same computer as Expo. */
function baseUrl(): string {
  const set = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  if (set) return set;
  return `http://${Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost'}:8000`;
}

/** status 0 means that no answer arrived: no internet, or the server is unreachable. */
export class ApiError extends Error {
  constructor(public status: number, public fields: string[] = [], public showEmergency = false, public showCenters = false) {
    super(`request failed (${status})`);
  }
}

async function request(path: string, body?: unknown, timeout = 20_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  let response: Response;
  try {
    response = await fetch(baseUrl() + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0);
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new ApiError(response.status, data.fields, data.detail?.show_emergency === true, data.detail?.show_centers === true);
  }
  return response;
}

const json = async <T>(path: string, body?: unknown, timeout?: number) =>
  (await request(path, body, timeout)).json() as Promise<T>;

async function transcribeInBrowser(address: string, uri: string): Promise<Heard> {
  try {
    const recording = await (await fetch(uri)).blob();
    const type = recording.type.split(';')[0] || 'audio/webm';
    const response = await fetch(address, { method: 'POST', headers: { 'Content-Type': type }, body: recording });
    if (!response.ok) throw new ApiError(response.status);
    return (await response.json()) as Heard;
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError(0);
  }
}

export const api = {
  contacts: () => json<Contact[]>('/reports/contacts'),
  centers: () => json<Center[]>('/reports/centers'),
  sidama: () => json<Record<string, string>>('/reports/texts?language=sid'),
  settings: () => json<AppSettings>('/reports/app-settings'),
  faqs: (language: Language) => json<Faq[]>(`/reports/faqs?language=${language}`),
  report: (body: ReportBody) => json<{ case_code: string }>('/reports', body, 30_000),
  emergency: (body: object) => json<{ case_code: string }>('/reports/emergency', body, 10_000),
  /** Stops the alarm of an alert that this phone sent. */
  mistake: async (client_ref: string) => { await request('/reports/emergency/mistake', { client_ref }, 10_000); },
  lookup: (case_code: string, pin: string) => json<CaseStatus>('/reports/lookup', { case_code, pin }),
  openMine: (case_code: string, owner_key: string) => json<OwnReport>('/reports/mine', { case_code, owner_key }),
  /** For a report from an older version: its code and PIN give it this phone's key. */
  linkMine: (case_code: string, owner_key: string, pin: string) => json<OwnReport>('/reports/mine/link', { case_code, owner_key, pin }),
  editMine: (case_code: string, owner_key: string, text: ReportText) =>
    json<OwnReport>('/reports/mine/edit', { case_code, owner_key, ...text }, 30_000),
  chat: (message: string, language: Language, history: Turn[]) =>
    json<ChatReply>('/ai/chat', { message, language, history }, 90_000),
  draft: (language: Language, history: Turn[]) => json<Draft>('/ai/report-draft', { language, history }, 120_000),
  speech: async (text: string, language: Language) =>
    new Uint8Array(await (await request('/ai/speech', { text, language }, 180_000)).arrayBuffer()),

  async transcribe(uri: string, language: Language): Promise<Heard> {
    const address = `${baseUrl()}/ai/transcribe?language=${language}`;
    if (Platform.OS === 'web') return transcribeInBrowser(address, uri);
    const task = FileSystem.createUploadTask(address, uri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
      headers: { 'Content-Type': 'audio/m4a' },
    });
    const timer = setTimeout(() => void task.cancelAsync(), 180_000);
    try {
      const result = await task.uploadAsync();
      if (!result || result.status !== 200) throw new ApiError(result?.status ?? 0);
      return JSON.parse(result.body) as Heard;
    } catch (error) {
      throw error instanceof ApiError ? error : new ApiError(0);
    } finally {
      clearTimeout(timer);
    }
  },
};
