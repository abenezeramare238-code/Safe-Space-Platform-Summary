export type Role = "admin" | "partner";
export type Status = "New" | "Accepted" | "In progress" | "Referred" | "Closed";
export const STATUSES: Status[] = ["New", "Accepted", "In progress", "Referred", "Closed"];
export type Language = "am" | "sid" | "en";
export const LANGUAGE_NAMES: Record<Language, string> = { am: "Amharic", sid: "Sidama", en: "English" };

export interface Me {
  id: string; name: string; email: string; role: Role;
  organization_id: string | null; organization_name: string | null; must_change_password: boolean;
}
export interface CaseRow {
  id: string; case_code: string; status: Status; is_emergency: boolean;
  assigned_to: string | null; assigned_name: string | null; created_at: string; updated_at: string;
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
export interface Summary { my_new: number; my_open: number; unassigned: number; organization_open: number }
export interface Emergency {
  id: string; case_code: string; latitude: number | null; longitude: number | null;
  accuracy_m: number | null; is_last_known: boolean; map_url: string | null; created_at: string;
}
export interface Organization { id: string; name: string; is_default: boolean; created_at: string }
export interface PartnerAccount {
  id: string; name: string; email: string; organization_id: string; is_active: boolean; must_change_password: boolean;
}
export interface Contact {
  id: string; organization_id: string; label: string; phone: string | null; telegram: string | null;
  is_emergency_sms: boolean; is_active: boolean;
}
export interface Faq { id: string; language: Language; question: string; answer: string; is_active: boolean }
export const CATEGORIES = {
  hotline: "Hotline", law: "Law", service: "Service", safety: "Safety", reference_case: "Reference case",
} as const;
export interface Knowledge {
  id: string; language: Language; category: keyof typeof CATEGORIES; title: string; content: string; is_active: boolean;
}
export interface Analytics {
  total: number; by_status: Record<Status, number>; emergencies_total: number;
  emergencies_unacknowledged: number; created_last_7_days: number; created_last_30_days: number;
  active_caseworkers: number;
  organizations: {
    organization_id: string; organization_name: string; total: number;
    by_status: Record<Status, number>; unassigned: number;
  }[];
}
