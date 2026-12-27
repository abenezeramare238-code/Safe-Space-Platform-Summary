export type Role = "admin" | "partner";
export type Status = "New" | "Accepted" | "In progress" | "Referred" | "Closed";
export const STATUSES: Status[] = ["New", "Accepted", "In progress", "Referred", "Closed"];
export type Language = "am" | "sid" | "en";
export const LANGUAGE_NAMES: Record<Language, string> = { am: "Amharic", sid: "Sidama", en: "English" };

export interface Me {
  id: string; name: string; email: string; role: Role;
  organization_id: string | null; organization_name: string | null; must_change_password: boolean;
  phone: string | null; job_title: string | null; languages: string | null; profile_completed: boolean;
}
export const STAFF_LANGUAGES = ["Amharic", "Sidama", "English", "Afaan Oromo", "Wolaytta", "Other"];
export interface CaseRow {
  id: string; case_code: string; status: Status; is_emergency: boolean;
  assigned_to: string | null; assigned_name: string | null; created_at: string; updated_at: string;
  waiting_too_long: boolean;
  /** She pressed "by mistake" in the app */
  by_mistake: boolean;
}
export interface HistoryRow {
  id: string; action: string; actor_name: string | null; from_status: Status | null;
  to_status: Status | null; reason: string | null; created_at: string;
}
export interface CaseDetail extends CaseRow {
  details: string | null; name: string | null; address: string | null; phone: string | null;
  contact_note: string | null; language: Language; latitude: number | null; longitude: number | null;
  location_accuracy_m: number | null; location_is_last_known: boolean; acknowledged_at: string | null;
  history: HistoryRow[];
}
export interface Summary { my_new: number; my_open: number; unassigned: number; organization_open: number; alarm_sound: string; alarm_version: string | null }
export interface Emergency {
  id: string; case_code: string; latitude: number | null; longitude: number | null;
  accuracy_m: number | null; is_last_known: boolean; map_url: string | null; created_at: string;
}
export interface PartnerAccount {
  id: string; name: string; email: string; phone: string | null; job_title: string | null; languages: string | null;
  profile_completed: boolean; is_active: boolean; must_change_password: boolean;
}
export interface Invitation { id: string; email: string; created_at: string; expires_at: string | null }
export interface InvitationCreated extends Invitation { link: string; emailed: boolean }
export const INVITE_CHOICES: [string, string][] = [["1", "1 day"], ["7", "7 days"], ["15", "15 days"], ["", "No time limit"]];
export interface PublicSettings {
  platform_name: string; tagline: string; tutorial_url: string | null; police_phone: string | null;
  advisor_enabled: boolean; voice_enabled: boolean;
}
export interface SystemSettings extends PublicSettings {
  waiting_hours: number; alarm_sound: string; alarm_audio_name: string | null; invite_days: number | null; email_ready: boolean; advisor_ready: boolean;
}
export interface Contact {
  id: string; label: string; phone: string | null; telegram: string | null;
  is_emergency_sms: boolean; is_active: boolean;
}
export interface Center {
  id: string; name: string; name_am: string | null; address: string; address_am: string | null; phone: string | null;
  note: string | null; note_am: string | null; coordinates: string | null; is_active: boolean;
}
export interface Faq { id: string; language: Language; question: string; answer: string; is_active: boolean }
export const CATEGORIES = {
  hotline: "Hotline", law: "Law", service: "Service", safety: "Safety", app_help: "Using the app", reference_case: "Reference case",
} as const;
export interface Knowledge {
  id: string; language: Language; category: keyof typeof CATEGORIES; title: string; content: string; is_active: boolean;
}
export interface AiCheck { name: "chat" | "sidama" | "read_aloud" | "speech_to_text"; ok: boolean; code: string | null; detail: string | null }
export interface Analytics {
  total: number; by_status: Record<Status, number>; unassigned: number; waiting_too_long: number;
  created_last_7_days: number; created_last_30_days: number; active_caseworkers: number;
  emergencies_total: number; emergencies_unacknowledged: number;
  median_emergency_response_minutes: number | null; emergencies_answered_in_5_minutes_percent: number | null;
  median_first_action_hours: number | null; closed_or_referred_percent: number | null;
  timeline: { start: string; written: number; emergencies: number }[];
  caseworkers: { name: string; open: number; finished: number }[];
}
export interface AppText { key: string; amharic: string; english: string; text: string | null; checked: boolean }
export interface AppTexts { working: boolean; rows: AppText[] }
export interface MyAnnouncement { id: string; title: string; text: string; created_at: string; read_at: string | null }
export interface SentAnnouncement extends Omit<MyAnnouncement, "read_at"> { to_all: boolean; readers: { name: string; read_at: string | null }[] }
