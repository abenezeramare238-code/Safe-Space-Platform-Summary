"""The admin's Overview as a PDF. It receives counts only, so it cannot leak anything about a case."""

import io
import re
from datetime import datetime, timedelta
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.graphics.shapes import Drawing, Line, Rect, String
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from ..schemas import AnalyticsOut

# Ethiopia is always three hours ahead of UTC, with no summer time.
HAWASSA = timedelta(hours=3)
FONTS = Path(__file__).parents[1] / "data" / "fonts"
for name in ("Regular", "Bold"):
    pdfmetrics.registerFont(TTFont(f"Ethiopic-{name}", str(FONTS / f"NotoSansEthiopic-{name}.ttf")))

INK, SOFT, LINE = colors.HexColor("#12303b"), colors.HexColor("#4a646e"), colors.HexColor("#dfeae9")
GREEN, RED, PALE = colors.HexColor("#12907b"), colors.HexColor("#b3122d"), colors.HexColor("#c9d6d8")
WIDTH = A4[0] - 36 * mm - 12  # the page frame keeps 6 points free on each side
_text = ParagraphStyle("text", fontName="Helvetica", fontSize=9.5, leading=13, textColor=INK)
_soft = ParagraphStyle("soft", parent=_text, textColor=SOFT)
_title = ParagraphStyle("title", parent=_text, fontName="Helvetica-Bold", fontSize=20, leading=25)
_head = ParagraphStyle("head", parent=_title, fontSize=12.5, leading=17, spaceBefore=12, spaceAfter=5)
_ETHIOPIC = re.compile(r"[\u1200-\u139f\u2d80-\u2ddf\uab00-\uab2f]+")


def _p(value: object, style: ParagraphStyle = _text) -> Paragraph:
    """The normal PDF font has no Amharic letters, so those get their own font."""
    font = "Ethiopic-Bold" if "Bold" in style.fontName else "Ethiopic-Regular"
    return Paragraph(_ETHIOPIC.sub(lambda m: f'<font name="{font}">{m[0]}</font>', escape(str(value))), style)


def _table(rows: list[list[object]], widths: list[float]) -> Table:
    table = Table([[_p(c) for c in row] for row in rows], colWidths=widths, hAlign="LEFT")
    table.setStyle(TableStyle([
        ("LINEBELOW", (0, 0), (-1, -2), 0.5, LINE), ("LEFTPADDING", (0, 0), (0, -1), 0),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    return table


def _legend(drawing: Drawing, y: float, items: list[tuple[str, colors.Color]]) -> None:
    x = 0.0
    for label, color in items:
        drawing.add(Rect(x, y, 8, 8, fillColor=color, strokeColor=None))
        drawing.add(String(x + 12, y + 1, label, fontName="Helvetica", fontSize=8.5, fillColor=SOFT))
        x += 26 + pdfmetrics.stringWidth(label, "Helvetica", 8.5)


def _round_up(value: int) -> int:
    """The top of the axis: a clean number that halves cleanly."""
    size = 1
    while True:
        for top in (2, 4, 6, 10):
            if top * size >= value:
                return top * size
        size *= 10


def _timeline(data: AnalyticsOut) -> Drawing:
    height, floor, left = 118, 16, 22
    drawing = Drawing(WIDTH, height + 38)
    _legend(drawing, height + 28, [("Written reports", GREEN), ("Emergency alerts", RED)])
    top = _round_up(max((t.written + t.emergencies for t in data.timeline), default=0))
    for value in (0, top // 2, top):
        y = floor + (height - floor) * value / top
        drawing.add(Line(left, y, WIDTH, y, strokeColor=LINE, strokeWidth=0.6))
        drawing.add(String(left - 5, y - 3, str(value), fontName="Helvetica", fontSize=8, fillColor=SOFT, textAnchor="end"))
    slot = (WIDTH - left) / len(data.timeline)
    bar = min(18, slot * 0.65)
    every = -(-len(data.timeline) // 8)
    for i, t in enumerate(data.timeline):
        x, y = left + slot * i + (slot - bar) / 2, float(floor)
        for value, color in ((t.written, GREEN), (t.emergencies, RED)):
            if value:
                tall = (height - floor) * value / top
                drawing.add(Rect(x, y, bar, max(0.8, tall - 1), fillColor=color, strokeColor=None))
                y += tall
        if i % every == 0:
            drawing.add(String(x + bar / 2, 4, f"{t.start.day} {t.start:%b}", fontName="Helvetica", fontSize=7.5,
                               fillColor=SOFT, textAnchor="middle"))
    return drawing


def _worker_bar(open_: int, finished: int, most: int, width: float) -> Drawing:
    drawing, x = Drawing(width, 9), 0.0
    for value, color in ((open_, GREEN), (finished, PALE)):
        if value:
            length = width * value / most
            drawing.add(Rect(x, 0, max(0.8, length - 1), 9, fillColor=color, strokeColor=None))
            x += length
    return drawing


def _workers(data: AnalyticsOut) -> list:
    most = max((w.open + w.finished for w in data.caseworkers), default=0) or 1
    bar = WIDTH - 85 * mm
    rows = [[_p("Caseworker", _soft), "", _p("Open", _soft), _p("Finished", _soft)]]
    rows += [[_p(w.name), _worker_bar(w.open, w.finished, most, bar - 12), _p(w.open), _p(w.finished)]
             for w in data.caseworkers]
    table = Table(rows, colWidths=[50 * mm, bar, 15 * mm, 20 * mm], repeatRows=1, hAlign="LEFT")
    table.setStyle(TableStyle([("LINEBELOW", (0, 0), (-1, -2), 0.5, LINE), ("LEFTPADDING", (0, 0), (0, -1), 0),
                               ("VALIGN", (0, 0), (-1, -1), "MIDDLE")]))
    legend = Drawing(WIDTH, 12)
    _legend(legend, 2, [("Open", GREEN), ("Referred or closed", PALE)])
    return [legend, table]


def _foot(canvas, document) -> None:
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(SOFT)
    canvas.drawString(18 * mm + 6, 11 * mm, "Counts only. This document holds no names, places, phone numbers or texts of any person who reported.")
    canvas.drawRightString(A4[0] - 18 * mm - 6, 11 * mm, str(document.page))


def overview(data: AnalyticsOut, platform: str, days: int, now: datetime) -> bytes:
    def with_unit(value: float | None, unit: str) -> str:
        return "No data yet" if value is None else f"{value:g}{unit}"

    half = [WIDTH * 0.36, WIDTH * 0.14] * 2
    numbers = [("All cases", data.total), ("Active caseworkers", data.active_caseworkers),
               ("Received in the last 7 days", data.created_last_7_days), ("Received in the last 30 days", data.created_last_30_days),
               ("Emergency alerts", data.emergencies_total), ("Alerts nobody has answered", data.emergencies_unacknowledged),
               ("Cases with no caseworker", data.unassigned), ("New cases waiting too long", data.waiting_too_long)]
    local = now + HAWASSA
    story = [
        _p(platform, _title), _p(f"Overview of the last {days} days, made on {local.day} {local:%B %Y at %H:%M}, Hawassa time.", _soft),
        _p("Numbers", _head), _table([[*numbers[i], *numbers[i + 1]] for i in range(0, 8, 2)], half),
        KeepTogether([_p("Reports received per " + ("week" if days == 90 else "day"), _head), _timeline(data)]),
        _p("Cases per caseworker", _head), *_workers(data),
        KeepTogether([_p("Cases by status", _head), _table([[k, v] for k, v in data.by_status.items()], [WIDTH * 0.36, WIDTH * 0.14])]),
        KeepTogether([_p(f"Success measures, last {days} days", _head), _table([
            ["Time to answer an emergency (median)", with_unit(data.median_emergency_response_minutes, " min")],
            ["Emergencies answered within 5 minutes", with_unit(data.emergencies_answered_in_5_minutes_percent, "%")],
            ["Time until a caseworker acts on a report (median)", with_unit(data.median_first_action_hours, " h")],
            ["Cases referred or closed", with_unit(data.closed_or_referred_percent, "%")],
        ], [WIDTH * 0.6, WIDTH * 0.25])]),
        Spacer(1, 4),
    ]
    out = io.BytesIO()
    SimpleDocTemplate(out, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=16 * mm, bottomMargin=20 * mm,
                      title="Overview", author="").build(story, onFirstPage=_foot, onLaterPages=_foot)
    return out.getvalue()
