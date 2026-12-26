"""Creates tables and MADE-UP demo data. Run once on an empty database."""
import os
from app.db import *
from app.main import ph

def seed():
    pw = os.environ["DEMO_PASSWORD"]
    assert len(pw) >= 12, "DEMO_PASSWORD needs 12+ characters"
    Base.metadata.create_all(engine)
    with Session() as s:
        if s.query(Staff).count(): return print("Already seeded")
        a, b = Org(name="DASSC (demo)", is_default=True), Org(name="Partner B (demo)")
        s.add_all([a, b]); s.flush()
        for email, role, org in [("admin", "admin", None), ("partner.a", "partner", a.id), ("partner.b", "partner", b.id)]:
            s.add(Staff(name=email, email=f"{email}@example.com", password_hash=ph.hash(pw), role=role,
                        organization_id=org, must_change_password=False))
        s.flush()
        for i, (org, mail) in enumerate([(a, "partner.a"), (b, "partner.b")], 1):
            worker = s.query(Staff).filter_by(email=f"{mail}@example.com").one()
            s.add(Report(case_code=f"0000000{i}", pin_hash=ph.hash("1234"), details="Made-up demo report",
                         name="Demo Person", address="Demo address", phone="0900000000", safe_contact="",
                         organization_id=org.id, assigned_to=worker.id))
        s.add(Contact(label="DASSC (made-up number)", phone="0900000000", telegram="", receives_sms=True))
        s.commit()
    print("Seeded")

if __name__ == "__main__": seed()
