import os, secrets, time
from collections import defaultdict
from typing import Literal
import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from fastapi import FastAPI, Depends, HTTPException, Header, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select, func
from .db import *

app = FastAPI(title="Safety app API")
ph = PasswordHasher()
JWT_SECRET = os.environ["JWT_SECRET"]
DUMMY = ph.hash("dummy-password")
hits = defaultdict(list)

def limit(key, n, window=900):
    t = time.time()
    hits[key] = [x for x in hits[key] if x > t - window]
    if len(hits[key]) >= n: raise HTTPException(429, "Too many attempts. Try later.")
    hits[key].append(t)

def verify(h, secret):
    try: return ph.verify(h, secret)
    except VerificationError: return False

def db():
    with Session() as s: yield s

def signed_in(authorization: str = Header(""), s=Depends(db)):
    try:
        data = jwt.decode(authorization.removeprefix("Bearer "), JWT_SECRET, algorithms=["HS256"])
        u = s.get(Staff, int(data["sub"]))
    except jwt.PyJWTError: u = None
    if not u or not u.is_active or data["v"] != u.password_hash[-12:]:
        raise HTTPException(401, "Sign in again")
    return u

def role(name):
    def check(u=Depends(signed_in)):
        if u.role != name or u.must_change_password: raise HTTPException(403, "Not allowed")
        return u
    return check
partner, admin = role("partner"), role("admin")

def pick(o, *keys): return {k: getattr(o, k) for k in keys}

# ---------- survivor ----------
Text_ = Field(min_length=1, max_length=5000)
class NewReport(BaseModel):
    details: str = Text_
    name: str = Text_
    address: str = Text_
    phone: str = Field(pattern=r"^\+?[0-9 ]{9,16}$")
    safe_contact: str = Field("", max_length=500)
    pin: str = Field(pattern=r"^[0-9]{4,8}$")
    organization_id: int | None = None
class Lookup(BaseModel):
    case_code: str = Field(pattern=r"^[0-9]{8}$")
    pin: str = Field(max_length=8)
class Location(BaseModel):
    latitude: float | None = Field(None, ge=-90, le=90)
    longitude: float | None = Field(None, ge=-180, le=180)

@app.get("/reports/config")
def config(s=Depends(db)):
    return {"contacts": [pick(c, "label", "phone", "telegram", "receives_sms") for c in s.scalars(select(Contact))],
            "faqs": [pick(f, "language", "question", "answer") for f in s.scalars(select(Faq))],
            "organizations": [pick(o, "id", "name", "is_default") for o in s.scalars(select(Org).where(Org.is_active))]}

@app.post("/reports", status_code=201)
def create_report(b: NewReport, req: Request, s=Depends(db)):
    limit(f"new:{req.client.host}", 20)
    q = select(Org).where(Org.is_active, Org.id == b.organization_id if b.organization_id else Org.is_default)
    org = s.scalar(q)
    if not org: raise HTTPException(422, "Organization not available")
    worker = s.scalar(select(Staff).where(Staff.organization_id == org.id, Staff.role == "partner", Staff.is_active)
                      .order_by(Staff.last_assigned_at.asc().nulls_first(), Staff.id).limit(1).with_for_update())
    if worker: worker.last_assigned_at = now()
    code = f"{secrets.randbelow(10**8):08d}"
    while s.scalar(select(Report.id).where(Report.case_code == code)):
        code = f"{secrets.randbelow(10**8):08d}"
    s.add(Report(**b.model_dump(exclude={"pin", "organization_id"}), case_code=code, pin_hash=ph.hash(b.pin),
                 organization_id=org.id, assigned_to=worker.id if worker else None))
    s.commit()
    return {"case_code": code}

@app.post("/reports/status")
def status(b: Lookup, req: Request, s=Depends(db)):
    limit(f"ip:{req.client.host}", 30); limit(f"code:{b.case_code}", 5)
    r = s.scalar(select(Report).where(Report.case_code == b.case_code))
    if not verify(r.pin_hash if r else DUMMY, b.pin) or not r: raise HTTPException(404, "Code or PIN is not correct")
    return {"status": r.status}

@app.post("/reports/alerts", status_code=201)
def alert(b: Location, req: Request, s=Depends(db)):
    limit(f"alert:{req.client.host}", 30)
    loc = None if b.latitude is None or b.longitude is None else f"{b.latitude},{b.longitude}"
    s.add(Alert(location=loc)); s.commit()
    return {"received": True}

# ---------- staff sign-in ----------
class Login(BaseModel):
    email: EmailStr
    password: str = Field(max_length=200)
class NewPassword(BaseModel):
    current: str = Field(max_length=200)
    new: str = Field(min_length=12, max_length=200)

def token(u):
    return jwt.encode({"sub": str(u.id), "v": u.password_hash[-12:], "exp": int(time.time()) + 8 * 3600}, JWT_SECRET, "HS256")
def me_view(u): return pick(u, "id", "name", "role", "organization_id", "must_change_password")

@app.post("/auth/login")
def login(b: Login, s=Depends(db)):
    limit(f"login:{b.email.lower()}", 10)
    u = s.scalar(select(Staff).where(Staff.email == b.email.lower()))
    if not verify(u.password_hash if u else DUMMY, b.password) or not u or not u.is_active:
        raise HTTPException(401, "Wrong email or password")
    return {"token": token(u), "user": me_view(u)}

@app.get("/auth/me")
def me(u=Depends(signed_in)): return me_view(u)

@app.post("/auth/change-password")
def change(b: NewPassword, u=Depends(signed_in), s=Depends(db)):
    limit(f"change:{u.id}", 10)
    if not verify(u.password_hash, b.current) or b.current == b.new: raise HTTPException(400, "Password not changed")
    u = s.get(Staff, u.id); u.password_hash = ph.hash(b.new); u.must_change_password = False; s.commit()
    return {"token": token(u)}

# ---------- partner ----------
STATUSES = Literal["New", "Accepted", "In progress", "Referred", "Closed"]
class SetStatus(BaseModel): status: STATUSES
class Escalate(BaseModel):
    to_staff_id: int
    reason: str = Text_

def own_case(s, u, case_id):
    r = s.get(Report, case_id)
    if not r or r.organization_id != u.organization_id: raise HTTPException(404, "Not found")
    return r
BRIEF = ("id", "case_code", "status", "assigned_to", "created_at")

@app.get("/partner/cases")
def cases(u=Depends(partner), s=Depends(db)):
    q = select(Report).where(Report.organization_id == u.organization_id).order_by(Report.id.desc())
    return [pick(r, *BRIEF) for r in s.scalars(q)]

@app.get("/partner/cases/{case_id}")
def case(case_id: int, u=Depends(partner), s=Depends(db)):
    r = own_case(s, u, case_id)
    h = s.scalars(select(History).where(History.report_id == r.id).order_by(History.id))
    return pick(r, *BRIEF, "details", "name", "address", "phone", "safe_contact") | {
        "history": [pick(x, "actor_id", "action", "old", "new", "reason", "created_at") for x in h]}

@app.patch("/partner/cases/{case_id}/status")
def set_status(case_id: int, b: SetStatus, u=Depends(partner), s=Depends(db)):
    r = own_case(s, u, case_id)
    s.add(History(report_id=r.id, actor_id=u.id, action="status", old=r.status, new=b.status))
    r.status = b.status; s.commit()
    return {"status": r.status}

@app.post("/partner/cases/{case_id}/escalate")
def escalate(case_id: int, b: Escalate, u=Depends(partner), s=Depends(db)):
    r = own_case(s, u, case_id); to = s.get(Staff, b.to_staff_id)
    if not to or not to.is_active or to.role != "partner" or to.organization_id != u.organization_id or to.id == r.assigned_to:
        raise HTTPException(422, "Choose another coworker in your organization")
    s.add(History(report_id=r.id, actor_id=u.id, action="escalate", old=str(r.assigned_to), new=str(to.id), reason=b.reason))
    r.assigned_to = to.id; s.commit()
    return {"assigned_to": to.id}

@app.get("/partner/coworkers")
def coworkers(u=Depends(partner), s=Depends(db)):
    q = select(Staff).where(Staff.organization_id == u.organization_id, Staff.is_active, Staff.id != u.id)
    return [pick(x, "id", "name") for x in s.scalars(q)]

@app.get("/partner/alerts")
def alerts(u=Depends(partner), s=Depends(db)):
    seen = set(s.scalars(select(Receipt.alert_id).where(Receipt.staff_id == u.id)))
    return [pick(a, "id", "location", "created_at") | {"seen": a.id in seen}
            for a in s.scalars(select(Alert).order_by(Alert.id.desc()).limit(100))]

@app.patch("/partner/alerts/{alert_id}")
def seen(alert_id: int, u=Depends(partner), s=Depends(db)):
    if not s.get(Alert, alert_id): raise HTTPException(404, "Not found")
    s.merge(Receipt(alert_id=alert_id, staff_id=u.id)); s.commit()
    return {"seen": True}

# ---------- admin: no personal report data ----------
class OrgIn(BaseModel):
    name: str = Text_
    is_active: bool = True
class PartnerIn(BaseModel):
    name: str = Text_
    email: EmailStr
    temporary_password: str = Field(min_length=12, max_length=200)
    organization_id: int
class Active(BaseModel): is_active: bool
class ContactIn(BaseModel):
    label: str = Text_
    phone: str = Text_
    telegram: str = ""
    receives_sms: bool = False
class FaqIn(BaseModel):
    language: Literal["am", "sid", "en"]
    question: str = Text_
    answer: str = Text_

@app.get("/admin/stats")
def stats(u=Depends(admin), s=Depends(db)):
    q = select(Report.organization_id, Report.status, func.count()).group_by(Report.organization_id, Report.status)
    return [{"organization_id": o, "status": st, "count": n} for o, st, n in s.execute(q)]

@app.get("/admin/organizations")
def orgs(u=Depends(admin), s=Depends(db)):
    return [pick(o, "id", "name", "is_default", "is_active") for o in s.scalars(select(Org))]

@app.post("/admin/organizations", status_code=201)
def add_org(b: OrgIn, u=Depends(admin), s=Depends(db)):
    if s.scalar(select(Org.id).where(Org.name == b.name)): raise HTTPException(409, "Name already used")
    o = Org(**b.model_dump()); s.add(o); s.commit(); return {"id": o.id}

@app.get("/admin/partners")
def partners(u=Depends(admin), s=Depends(db)):
    return [pick(x, "id", "name", "email", "organization_id", "is_active")
            for x in s.scalars(select(Staff).where(Staff.role == "partner"))]

@app.post("/admin/partners", status_code=201)
def add_partner(b: PartnerIn, u=Depends(admin), s=Depends(db)):
    if not s.get(Org, b.organization_id): raise HTTPException(422, "Unknown organization")
    if s.scalar(select(Staff.id).where(Staff.email == b.email.lower())): raise HTTPException(409, "Email already used")
    x = Staff(name=b.name, email=b.email.lower(), password_hash=ph.hash(b.temporary_password),
              role="partner", organization_id=b.organization_id)
    s.add(x); s.commit(); return {"id": x.id}

@app.patch("/admin/partners/{staff_id}")
def set_partner(staff_id: int, b: Active, u=Depends(admin), s=Depends(db)):
    x = s.get(Staff, staff_id)
    if not x or x.role != "partner": raise HTTPException(404, "Not found")
    x.is_active = b.is_active; s.commit(); return {"is_active": x.is_active}

def crud(path, model, schema):
    @app.get(path)
    def read(u=Depends(admin), s=Depends(db)):
        return [{c.name: getattr(x, c.name) for c in model.__table__.columns} for x in s.scalars(select(model))]
    @app.post(path, status_code=201)
    def add(b: schema, u=Depends(admin), s=Depends(db)):
        x = model(**b.model_dump()); s.add(x); s.commit(); return {"id": x.id}
    @app.patch(path + "/{item_id}")
    def edit(item_id: int, b: schema, u=Depends(admin), s=Depends(db)):
        x = s.get(model, item_id)
        if not x: raise HTTPException(404, "Not found")
        for k, v in b.model_dump().items(): setattr(x, k, v)
        s.commit(); return {"id": x.id}
    @app.delete(path + "/{item_id}", status_code=204)
    def remove(item_id: int, u=Depends(admin), s=Depends(db)):
        x = s.get(model, item_id)
        if x: s.delete(x); s.commit()
crud("/admin/contacts", Contact, ContactIn)
crud("/admin/faqs", Faq, FaqIn)

from fastapi.middleware.cors import CORSMiddleware
from .ai import router
app.include_router(router)
app.add_middleware(CORSMiddleware, allow_origins=[os.environ.get("DASHBOARD_ORIGIN", "http://localhost:3000")],
                   allow_methods=["*"], allow_headers=["*"])
