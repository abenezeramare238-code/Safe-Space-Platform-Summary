const MESSAGES: Record<string, string> = {
  wrong_email_or_password: "The email or password is wrong.",
  too_many_attempts: "Too many attempts. Wait 15 minutes and try again.",
  too_many_requests: "Too many requests. Wait a minute and try again.",
  wrong_current_password: "Your current password is wrong.",
  choose_a_different_password: "Choose a password you have not used here.",
  email_already_used: "Another account already uses this email.",
  invitation_not_valid: "This invitation has expired, was cancelled, or was already used. Ask your administrator for a new one.",
  already_accepted: "This person has already joined.",
  phone_or_telegram_required: "Add a phone number or a Telegram name.",
  emergency_sms_needs_a_phone: "A contact for emergency SMS needs a phone number.",
  already_assigned: "A coworker already has this case.",
  already_acknowledged: "A coworker has already responded.",
  acknowledge_the_alert_first: "Respond to the emergency alert first.",
  not_a_mistake: "This alert was already cancelled, or she did not call it a mistake.",
  not_a_coworker: "That person is no longer available. Choose someone else.",
  audio_too_large: "The file is too large. The limit is 3 MB.",
  not_an_audio_file: "This is not an audio file that can be used. Try an MP3 or WAV file.",
  upload_an_alarm_first: "Upload an audio file first.",
  nobody_to_reach: "There is no active caseworker to send this to.",
  status_unchanged: "The case already has this status.",
  advisor_not_set_up: "Add ADDIS_API_KEY to the server’s .env file first.",
  case_not_found: "This case does not exist or belongs to another organization.",
};

export class ApiError extends Error {
  constructor(public status: number, public code: string, fields?: string[]) {
    super(
      MESSAGES[code] ??
        (fields?.length
          ? `Check: ${fields.map((f) => (f === "coordinates" ? "the place on the map needs two numbers with a comma, like 7.0273, 38.4656" : f.replaceAll("_", " "))).join(", ")}.`
          : status >= 500
            ? "The server did not answer. Try again in a moment."
            : "That did not work. Try again."),
    );
  }
}

async function send(path: string, method: string, body?: unknown): Promise<Response> {
  try {
    return await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        "X-Requested-With": "dashboard",
        ...(body === undefined || body instanceof Blob ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined || body instanceof Blob ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(503, "offline");
  }
}

/** Requests made by someone who is not signed in yet. */
const OPEN = ["/auth/login", "/auth/invitation", "/auth/invitation/accept", "/reports/app-settings"];

let refreshing: Promise<boolean> | null = null;

/** Renew the short access cookie. Simultaneous callers share one request. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= send("/auth/refresh", "POST")
    .then((r) => r.ok, () => false)
    .finally(() => { refreshing = null; });
  return refreshing;
}

export const SIGNED_OUT = "signed-out";

async function request(path: string, method: string, body?: unknown): Promise<Response> {
  let response = await send(path, method, body);
  if (response.status === 401 && !OPEN.includes(path) && (await refreshSession())) {
    response = await send(path, method, body);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401 && !OPEN.includes(path)) window.dispatchEvent(new Event(SIGNED_OUT));
    throw new ApiError(response.status, typeof data.detail === "string" ? data.detail : "unknown", data.fields);
  }
  return response;
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await request(path, method, body);
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const loadBytes = async (path: string): Promise<ArrayBuffer> => (await request(path, "GET")).arrayBuffer();

/** Saves a file from the server on this computer. */
export async function download(path: string, name: string): Promise<void> {
  const address = URL.createObjectURL(await (await request(path, "GET")).blob());
  const link = document.createElement("a");
  link.href = address;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(address), 10_000);
}

export const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "That did not work. Try again.";
