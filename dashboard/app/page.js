"use client";
import { useEffect, useState } from "react";
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function Table({ rows, actions }) {
  if (!rows.length) return <p>Nothing yet.</p>;
  const keys = Object.keys(rows[0]);
  return <table><thead><tr>{keys.map(k => <th key={k}>{k}</th>)}<th /></tr></thead><tbody>
    {rows.map((r, i) => <tr key={i}>{keys.map(k => <td key={k}>{String(r[k] ?? "")}</td>)}<td>{actions?.(r)}</td></tr>)}
  </tbody></table>;
}
function Form({ fields, label, onSend }) {
  return <form onSubmit={async e => { e.preventDefault(); const f = e.target; if (await onSend(Object.fromEntries(new FormData(f)))) f.reset(); }}>
    {fields.map(([name, type = "text"]) => <input key={name} name={name} type={type} placeholder={name} required={name !== "telegram"} />)}
    <button>{label}</button></form>;
}

export default function Page() {
  const [token, setToken] = useState(""), [user, setUser] = useState(null), [error, setError] = useState("");
  const [data, setData] = useState({}), [open, setOpen] = useState(null);

  async function api(path, method = "GET", body, t = token) {
    setError("");
    try {
      const r = await fetch(API + path, { method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + t }, body: body && JSON.stringify(body) });
      const j = r.status === 204 ? {} : await r.json();
      if (!r.ok) throw new Error(typeof j.detail === "string" ? j.detail : "Check the fields");
      return j;
    } catch (e) { setError(e.message); return null; }
  }
  const lists = user?.role === "admin" ? ["stats", "organizations", "partners", "contacts", "faqs"] : ["alerts", "cases", "coworkers"];
  async function load() {
    const next = {};
    for (const n of lists) next[n] = (await api(`/${user.role}/${n}`)) || [];
    setData(next);
  }
  useEffect(() => {
    if (!user || user.must_change_password) return;
    load(); const id = setInterval(load, 20000); return () => clearInterval(id);
  }, [user, token]);
  const act = async (path, method, body) => { const ok = await api(path, method, body); if (ok) load(); return ok; };
  const show = async id => setOpen(await api(`/partner/cases/${id}`));
  const err = <p role="alert" style={{ color: "#b00020" }}>{error}</p>;

  if (!user) return <section><h1>Staff sign in</h1>{err}
    <Form label="Sign in" fields={[["email", "email"], ["password", "password"]]} onSend={async v => {
      const r = await api("/auth/login", "POST", v); if (r) { setToken(r.token); setUser(r.user); } }} /></section>;
  if (user.must_change_password) return <section><h1>Choose a new password (12+ characters)</h1>{err}
    <Form label="Change" fields={[["current", "password"], ["new", "password"]]} onSend={async v => {
      const r = await api("/auth/change-password", "POST", v); if (r) { setToken(r.token); setUser({ ...user, must_change_password: false }); } }} /></section>;

  const S = (title, name, extra, actions) => <section><h2>{title}</h2><Table rows={data[name] || []} actions={actions} />{extra}</section>;
  const remove = kind => r => <button onClick={() => act(`/admin/${kind}/${r.id}`, "DELETE")}>Delete</button>;
  return <main>
    <h1>{user.name} ({user.role})</h1><button onClick={() => { setUser(null); setToken(""); setData({}); setOpen(null); }}>Sign out</button>{err}
    {user.role === "admin" ? <>
      {S("Case counts", "stats")}
      {S("Organizations", "organizations", <Form label="Add" fields={[["name"]]} onSend={v => act("/admin/organizations", "POST", v)} />)}
      {S("Partners", "partners", <Form label="Create account" fields={[["name"], ["email", "email"], ["temporary_password", "password"], ["organization_id", "number"]]}
        onSend={v => act("/admin/partners", "POST", v)} />, r => <button onClick={() => act(`/admin/partners/${r.id}`, "PATCH", { is_active: !r.is_active })}>{r.is_active ? "Disable" : "Enable"}</button>)}
      {S("Contacts", "contacts", <Form label="Add" fields={[["label"], ["phone"], ["telegram"]]} onSend={v => act("/admin/contacts", "POST", { ...v, receives_sms: true })} />, remove("contacts"))}
      {S("FAQs (language: am, sid or en)", "faqs", <Form label="Add" fields={[["language"], ["question"], ["answer"]]} onSend={v => act("/admin/faqs", "POST", v)} />, remove("faqs"))}
    </> : <>
      {S("Emergency alerts", "alerts", null, a => <>
        {a.location && <a href={`https://maps.google.com/?q=${a.location}`} target="_blank" rel="noreferrer">Map</a>}
        {!a.seen && <button onClick={() => act(`/partner/alerts/${a.id}`, "PATCH")}>Mark seen</button>}</>)}
      {S("Cases", "cases", null, r => <button onClick={() => show(r.id)}>Open</button>)}
      {open && <section key={open.id}><h2>Case {open.case_code}</h2>
        {["details", "name", "address", "phone", "safe_contact"].map(k => <p key={k}><b>{k}:</b> {open[k]}</p>)}
        <select value={open.status} onChange={async e => { if (await act(`/partner/cases/${open.id}/status`, "PATCH", { status: e.target.value })) show(open.id); }}>
          {["New", "Accepted", "In progress", "Referred", "Closed"].map(x => <option key={x}>{x}</option>)}</select>
        <form onSubmit={async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target));
          if (await act(`/partner/cases/${open.id}/escalate`, "POST", v)) show(open.id); }}>
          <select name="to_staff_id" required>{(data.coworkers || []).map(w => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
          <input name="reason" placeholder="reason" required /><button>Escalate</button></form>
        <h3>History</h3><Table rows={open.history} /></section>}
    </>}
  </main>;
}
