"""The admin writes to caseworkers. Everyone sees only what was sent to them."""


async def _send(admin, **body):
    return await admin.post("/admin/announcements", json={"title": "Meeting", "text": "Monday at nine"} | body)


async def test_everyone_or_only_the_chosen_ones(world, login):
    admin, one, two = await login(world.admin), await login(world.a1), await login(world.a2)
    assert (await _send(admin, title="All")).json() == {"sent_to": 3}
    assert (await _send(admin, title="One", to=[str(world.a1.id)])).json() == {"sent_to": 1}
    mine = (await one.get("/partner/announcements")).json()
    assert [(a["title"], a["read_at"]) for a in mine] == [("One", None), ("All", None)]
    assert [a["title"] for a in (await two.get("/partner/announcements")).json()] == ["All"]

    path = f"/partner/announcements/{mine[0]['id']}/read"
    assert (await two.post(path)).status_code == 404
    assert (await one.post(path)).status_code == 204
    first = (await one.get("/partner/announcements")).json()[0]["read_at"]
    await one.post(path)
    assert first and (await one.get("/partner/announcements")).json()[0]["read_at"] == first
    sent = (await admin.get("/admin/announcements")).json()
    assert [(s["title"], s["to_all"], len(s["readers"])) for s in sent] == [("One", False, 1), ("All", True, 3)]
    assert sent[0]["readers"][0]["read_at"] and not any(r["read_at"] for r in sent[1]["readers"])

    assert (await admin.delete(f"/admin/announcements/{sent[0]['id']}")).status_code == 204
    assert [a["title"] for a in (await one.get("/partner/announcements")).json()] == ["All"]


async def test_who_may_send_and_to_whom(world, anon, login):
    admin, partner = await login(world.admin), await login(world.a1)
    for client in (partner, anon):
        assert (await _send(client)).status_code in (401, 403)
        assert (await client.get("/admin/announcements")).status_code in (401, 403)
        assert (await client.get("/admin/analytics/report.pdf")).status_code in (401, 403)
    assert (await anon.get("/partner/announcements")).status_code == 401
    for bad in ({"title": " "}, {"text": ""}, {"to": []}):
        assert (await _send(admin, **bad)).status_code == 422
    assert (await _send(admin, to=[str(world.admin.id)])).status_code == 409
    await admin.patch(f"/admin/partners/{world.a2.id}", json={"is_active": False})
    assert (await _send(admin, to=[str(world.a1.id), str(world.a2.id)])).status_code == 409
    assert (await _send(admin)).json() == {"sent_to": 2}


async def test_graph_counts_and_pdf(world, anon, login, report_body):
    for _ in range(3):
        await anon.post("/reports", json=report_body)
    await anon.post("/reports/emergency", json={})
    admin = await login(world.admin)
    for days, length in (("7", 7), ("30", 30), ("90", 13)):
        response = await admin.get("/admin/analytics", params={"days": days})
        line = response.json()["timeline"]
        assert len(line) == length and (line[-1]["written"], line[-1]["emergencies"]) == (3, 1)
        assert sum(t["written"] for t in line) == 3
        workers = response.json()["caseworkers"]
        assert {w["name"] for w in workers} >= {"a1", "a2"} and sum(w["open"] for w in workers) == 3
        assert not any(str(v) in response.text for k, v in report_body.items() if k in ("details", "name", "address", "phone"))
        pdf = await admin.get("/admin/analytics/report.pdf", params={"days": days})
        assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF") and "attachment" in pdf.headers["content-disposition"]


async def test_pdf_takes_amharic_names_and_an_empty_start(world, login):
    from app.schemas import AnalyticsOut, WorkerCount
    from app.security import utcnow
    from app.services import pdf

    admin = await login(world.admin)
    empty = AnalyticsOut.model_validate((await admin.get("/admin/analytics")).json())
    empty.caseworkers = [WorkerCount(name="አበባ <b> & Co", open=0, finished=0)] * 60
    assert pdf.overview(empty, "ሰላም Space", 30, utcnow()).startswith(b"%PDF")
