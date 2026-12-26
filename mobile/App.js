import { useEffect, useState } from "react";
import { AppState, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StatusBar, Text, TextInput, View } from "react-native";
import * as Store from "expo-secure-store";
import * as Crypto from "expo-crypto";
import * as Location from "expo-location";
import * as SMS from "expo-sms";
import * as ScreenCapture from "expo-screen-capture";
import { createAudioPlayer, useAudioRecorder, AudioModule, RecordingPresets, setAudioModeAsync } from "expo-audio";
import { File } from "expo-file-system";
import { fetch } from "expo/fetch";
import { TEXT } from "./text";

const API = process.env.EXPO_PUBLIC_API_URL;
async function api(path, body) {
  const form = body instanceof FormData, c = new AbortController(), t = setTimeout(() => c.abort(), 45000);
  try {
    const r = await fetch(API + path, body ? { method: "POST", signal: c.signal, headers: form ? {} : { "Content-Type": "application/json" }, body: form ? body : JSON.stringify(body) } : { signal: c.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}
let player;
const stopAudio = () => { try { player?.remove(); } catch {} player = null; };

async function hashPin(pin, salt) { return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, salt + pin); }
async function savePin(pin) {
  const salt = Crypto.randomUUID();
  await Store.setItemAsync("pin", JSON.stringify({ salt, hash: await hashPin(pin, salt) }));
}
function compute(s) {
  const parts = s.match(/\d*\.?\d+|[+\-×÷]/g) || [];
  const terms = [Number(parts[0]) || 0];
  for (let i = 1; i + 1 < parts.length; i += 2) {
    const op = parts[i], n = Number(parts[i + 1]);
    if (op === "×") terms.push(terms.pop() * n);
    else if (op === "÷") terms.push(terms.pop() / n);
    else terms.push(op === "-" ? -n : n);
  }
  const out = terms.reduce((a, b) => a + b, 0);
  return Number.isFinite(out) ? String(Math.round(out * 1e8) / 1e8) : "Error";
}

function Calculator({ unlock }) {
  const [v, setV] = useState("");
  async function press(k) {
    if (k === "C") return setV("");
    if (k !== "=") return setV(x => (x === "Error" ? "" : x) + k);
    const saved = await Store.getItemAsync("pin");
    if (saved && /^\d{4,8}$/.test(v)) {
      const { salt, hash } = JSON.parse(saved);
      if ((await hashPin(v, salt)) === hash) return unlock();
    }
    setV(compute(v));
  }
  return <View style={{ flex: 1, backgroundColor: "#111", justifyContent: "flex-end", padding: 12, paddingBottom: 36 }}>
    <Text style={{ color: "#fff", fontSize: 48, textAlign: "right", margin: 12 }} numberOfLines={1}>{v || "0"}</Text>
    {["C÷", "789×", "456-", "123+", "0.="].map(row => <View key={row} style={{ flexDirection: "row" }}>
      {[...row].map(k => <Pressable key={k} onPress={() => press(k)} style={{ flex: 1, margin: 4, padding: 20, borderRadius: 8, backgroundColor: "#333", alignItems: "center" }}>
        <Text style={{ color: "#fff", fontSize: 26 }}>{k}</Text></Pressable>)}
    </View>)}
  </View>;
}

const Btn = ({ title, onPress, onLongPress, color = "#6d3b6e", big }) => <Pressable onPress={onPress} onLongPress={onLongPress} delayLongPress={2000}
  style={{ backgroundColor: color, padding: big ? 36 : 18, borderRadius: 22, marginVertical: 7, alignItems: "center" }}>
  <Text style={{ color: "#fff", fontSize: big ? 24 : 19, fontWeight: "600", textAlign: "center" }}>{title}</Text></Pressable>;
const Input = p => <TextInput autoCorrect={false} autoComplete="off" placeholderTextColor="#7a6a7d" {...p}
  style={{ backgroundColor: "#fff", borderColor: "#c9b3d6", borderWidth: 1, borderRadius: 16, padding: 16, fontSize: 18, marginVertical: 6, color: "#2d1b30" }} />;
const Note = ({ children }) => <Text style={{ fontSize: 17, color: "#3d2640", marginVertical: 8 }}>{children}</Text>;

function PinSetup({ t, done }) {
  const [a, setA] = useState(""), [b, setB] = useState("");
  const ok = /^\d{4,8}$/.test(a) && a === b;
  return <>
    <Input placeholder={t.newpin} value={a} onChangeText={setA} secureTextEntry keyboardType="number-pad" />
    <Input placeholder={t.again} value={b} onChangeText={setB} secureTextEntry keyboardType="number-pad" />
    <Btn title={t.start} color={ok ? "#6d3b6e" : "#b8a9bb"} onPress={async () => { if (ok) { await savePin(a); done(); } }} />
  </>;
}

function Advisor({ t, lang, report, help }) {
  const [text, setText] = useState(""), [chat, setChat] = useState([]), [msg, setMsg] = useState(""), [rec, setRec] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [faqs, setFaqs] = useState([]);
  useEffect(() => { api("/reports/config").then(c => setFaqs(c.faqs.filter(f => f.language === lang))).catch(() => {}); }, []);
  const attempt = async fn => { setMsg("…"); try { await fn(); setMsg(""); } catch { setMsg(t.fail); } };

  async function mic() {
    if (!rec) return attempt(async () => {
      if (!(await AudioModule.requestRecordingPermissionsAsync()).granted) throw new Error();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record({ forDuration: 60 }); setRec(true);
    });
    setRec(false);
    await attempt(async () => {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const file = new File(recorder.uri);
      try {
        const form = new FormData(); form.append("audio", file);
        setText((await api(`/reports/ai/transcribe?language=${lang}`, form)).text);
      } finally { try { file.delete(); } catch {} }
    });
  }
  const send = () => attempt(async () => {
    const r = await api("/reports/ai/chat", { text, language: lang });
    setChat(c => [...c, { me: true, text }, { text: r.reply }]); setText("");
    if (r.danger) help();
  });
  const play = s => attempt(async () => {
    const r = await api("/reports/ai/speech", { text: s.slice(0, 2000), language: lang });
    stopAudio(); player = createAudioPlayer({ uri: r.audio_url }); player.play();
  });
  const mine = () => chat.filter(m => m.me).map(m => m.text).join("\n");

  return <>
    <Note>{t.notice}</Note>
    {faqs.map((f, i) => <View key={i}><Note>• {f.question}{"\n"}{f.answer}</Note>{lang !== "en" && <Btn title={t.play} onPress={() => play(f.answer)} />}</View>)}
    {chat.map((m, i) => <View key={i} style={{ backgroundColor: m.me ? "#f4dce4" : "#ebe2f5", borderRadius: 16, padding: 12, marginVertical: 4 }}>
      <Note>{m.text}</Note>{!m.me && lang === "am" && !!m.text && <Btn title={t.play} onPress={() => play(m.text)} />}</View>)}
    <Note>{msg}</Note>
    <Input placeholder={t.type} value={text} onChangeText={setText} multiline />
    <Btn title={rec ? t.stop : t.mic} onPress={mic} />
    {lang !== "sid" && !!text && <Btn title={t.send} onPress={send} />}
    {(chat.length > 0 || !!text) && <Btn title={t.report} onPress={async () => {
      let summary = mine() || text;
      if (lang !== "sid") { setMsg("…"); try { summary = (await api("/reports/ai/summary", { text: summary, language: lang })).summary; } catch {} }
      report(summary);
    }} />}
  </>;
}

function ReportForm({ t, initial }) {
  const [f, setF] = useState({ details: initial, name: "", address: "", phone: "", safe_contact: "", pin: "" });
  const [confirm, setConfirm] = useState(false), [code, setCode] = useState(""), [msg, setMsg] = useState("");
  const field = (k, label, extra) => <Input key={k} placeholder={label} value={f[k]} onChangeText={v => setF({ ...f, [k]: v })} {...extra} />;
  const valid = f.details && f.name && f.address && /^\+?[0-9 ]{9,16}$/.test(f.phone) && /^\d{4,8}$/.test(f.pin);
  if (code) return <><Note>{t.code}</Note><Text style={{ fontSize: 40, textAlign: "center" }}>{code}</Text><Note>{t.keep}</Note></>;
  return <>
    <Note>{t.who}</Note>
    {field("details", t.details, { multiline: true })}{field("name", t.name)}{field("address", t.address)}
    {field("phone", t.phone, { keyboardType: "phone-pad" })}{field("safe_contact", t.safe)}
    {field("pin", t.casepin, { keyboardType: "number-pad", secureTextEntry: true })}
    <Note>{msg}</Note>
    {!confirm ? <Btn title={t.send} color={valid ? "#6d3b6e" : "#b8a9bb"} onPress={() => valid && setConfirm(true)} /> : <>
      <Note>{t.who}</Note>
      <Btn title={t.send} onPress={async () => { setMsg("…"); try { setCode((await api("/reports", f)).case_code); } catch { setMsg(t.fail); } }} />
      <Btn title={t.cancel} color="#777" onPress={() => setConfirm(false)} />
    </>}
  </>;
}

function MyCase({ t }) {
  const [code, setCode] = useState(""), [pin, setPin] = useState(""), [out, setOut] = useState("");
  return <>
    <Input placeholder={t.code} value={code} onChangeText={setCode} keyboardType="number-pad" />
    <Input placeholder="PIN" value={pin} onChangeText={setPin} keyboardType="number-pad" secureTextEntry />
    <Btn title={t.check} onPress={async () => { try { setOut((await api("/reports/status", { case_code: code, pin })).status); } catch { setOut(t.fail); } }} />
    <Note>{out}</Note>
  </>;
}

function Inner({ lock }) {
  const [screen, setScreen] = useState("home"), [lang, setLang] = useState("am"), [draft, setDraft] = useState("");
  const [contacts, setContacts] = useState([]), [msg, setMsg] = useState("");
  const t = TEXT[lang];
  useEffect(() => {
    Store.getItemAsync("lang").then(x => x && setLang(x));
    Store.getItemAsync("contacts").then(x => x && setContacts(JSON.parse(x)));
    api("/reports/config").then(c => { setContacts(c.contacts); Store.setItemAsync("contacts", JSON.stringify(c.contacts)); }).catch(() => {});
  }, []);
  const go = s => { stopAudio(); setMsg(""); setScreen(s); };

  async function alert() {
    setMsg("…");
    let spot = {};
    try {
      if ((await Location.requestForegroundPermissionsAsync()).granted) {
        const p = (await Promise.race([Location.getCurrentPositionAsync({}), new Promise(r => setTimeout(r, 8000))])) || (await Location.getLastKnownPositionAsync());
        if (p) spot = { latitude: p.coords.latitude, longitude: p.coords.longitude };
      }
    } catch {}
    try { await api("/reports/alerts", spot); setMsg(t.sent); }
    catch {
      const numbers = contacts.filter(c => c.receives_sms).map(c => c.phone);
      const where = spot.latitude ? `https://maps.google.com/?q=${spot.latitude},${spot.longitude}` : "location unknown";
      if (numbers.length && (await SMS.isAvailableAsync())) { setMsg(t.sms); await SMS.sendSMSAsync(numbers, `EMERGENCY. Please help. ${where}`); }
      else setMsg(t.fail);
    }
  }
  const calls = contacts.map((c, i) => <View key={i}>
    <Btn title={`${t.call}: ${c.label}`} onPress={() => Linking.openURL(`tel:${c.phone}`)} />
    {!!c.telegram && <Btn title={t.telegram} onPress={() => Linking.openURL(`https://t.me/${c.telegram.replace("@", "")}`)} />}
  </View>);

  return <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: "#fbf6fa" }}>
    <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 50, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Btn title={t.exit} color="#2d1b30" onPress={lock} />
      {screen !== "home" && <Btn title="←" color="#9a7aa8" onPress={() => go("home")} />}
      <Text style={{ fontSize: 26, color: "#6d3b6e", textAlign: "center", marginVertical: 10 }}>✿ {t.alone} ✿</Text>
      {screen === "home" && <>
        <Btn big title={t.alert} color="#c4122f" onLongPress={alert} />
        <Note>{msg}</Note>
        {["advisor", "contact", "mycase", "settings"].map(s => <Btn key={s} title={t[s]} onPress={() => go(s)} />)}
      </>}
      {screen === "advisor" && <Advisor t={t} lang={lang} report={s => { setDraft(s); go("form"); }} help={() => { go("contact"); setMsg("danger"); }} />}
      {screen === "contact" && <>{msg === "danger" && <Note>{t.danger}</Note>}{calls}<Btn title={t.report} onPress={() => { setDraft(""); go("form"); }} /></>}
      {screen === "form" && <ReportForm t={t} initial={draft} />}
      {screen === "mycase" && <MyCase t={t} />}
      {screen === "settings" && <>
        {[["am", "አማርኛ"], ["sid", "Sidaamu Afoo"], ["en", "English"]].map(([k, n]) => <Btn key={k} title={n} color={k === lang ? "#6d3b6e" : "#9a7aa8"} onPress={() => { setLang(k); Store.setItemAsync("lang", k); }} />)}
        <PinSetup t={t} done={() => go("home")} />
      </>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

export default function App() {
  const [state, setState] = useState("loading");
  ScreenCapture.usePreventScreenCapture();
  const lock = () => { stopAudio(); setState("calc"); };
  useEffect(() => {
    if (Platform.OS === "ios") ScreenCapture.enableAppSwitcherProtectionAsync?.().catch(() => {});
    Store.getItemAsync("pin").then(p => { setState(p ? "calc" : "welcome"); });
    const sub = AppState.addEventListener("change", s => { if (s === "background") { stopAudio(); setState(x => (x === "open" ? "calc" : x)); } });
    return () => sub.remove();
  }, []);
  if (state === "loading") return <View style={{ flex: 1, backgroundColor: "#111" }} />;
  return <View style={{ flex: 1 }}>
    <StatusBar barStyle={state === "calc" ? "light-content" : "dark-content"} />
    {state === "calc" && <Calculator unlock={() => setState("open")} />}
    {state === "welcome" && <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 70 }}>
      {["am", "en"].map(l => <Note key={l}>{TEXT[l].welcome}</Note>)}
      <PinSetup t={TEXT.am} done={() => setState("calc")} />
    </ScrollView>}
    {state === "open" && <Inner lock={lock} />}
  </View>;
}
