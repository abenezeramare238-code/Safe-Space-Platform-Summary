"""help texts for the new report, case and name pages

Revision ID: 0006
Revises: 0005
"""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None

TEXTS = [
    ("On the home page press Contact and report, then Write a report. Before you write your details the app says who will see them, and you can cancel.",
     "On the home page press Write a report. Before you write your details the app says who will see them, and you can go back."),
    ("በመነሻ ገጹ ላይ ማግኘትና ሪፖርት፣ ከዚያ ሪፖርት ጻፊ የሚለውን ተጫኚ። የግል መረጃሽን ከመጻፍሽ በፊት ማን እንደሚያየው ይነገርሻል፤ መሰረዝም ትችያለሽ።",
     "በመነሻ ገጹ ላይ ሪፖርት ጻፊ የሚለውን ተጫኚ። የግል መረጃሽን ከመጻፍሽ በፊት ማን እንደሚያየው ይነገርሻል፤ ወደኋላ መመለስም ትችያለሽ።"),
    ("Press My case on the home page. Type your case code and the PIN you had when you sent the report.",
     "Press My case on the home page. Press a saved case and type your PIN to read your report. You can change it until the case is referred or closed. For another case, type its code and the PIN you had when you sent the report."),
    ("በመነሻ ገጹ ላይ ጉዳዬ የሚለውን ተጫኚ። የጉዳይ ቁጥርሽንና ሪፖርቱን ስትልኪ የነበረሽን ፒን ጻፊ።",
     "በመነሻ ገጹ ላይ ጉዳዬ የሚለውን ተጫኚ። ሪፖርትሽን ለማንበብ የተቀመጠውን ጉዳይ ተጭነሽ ፒንሽን ጻፊ። ጉዳዩ እስኪተላለፍ ወይም እስኪዘጋ ድረስ ማስተካከል ትችያለሽ። ለሌላ ጉዳይ ቁጥሩንና ሪፖርቱን ስትልኪ የነበረሽን ፒን ጻፊ።"),
    ("Change them later in Settings, with Name and icon.",
     "It can look like a calculator, a camera, a game and others, but it always opens as a calculator. Change them later in Settings, with Name and icon."),
    ("በኋላ በቅንብሮች ውስጥ ስምና ምልክት በሚለው መቀየር ትችያለሽ።",
     "የሂሳብ ማስያ፣ ካሜራ፣ ጨዋታ ወይም ሌላ ሊመስል ይችላል፤ ሁልጊዜ የሚከፈተው ግን የሂሳብ ማስያ ነው። በኋላ በቅንብሮች ውስጥ ስምና ምልክት በሚለው መቀየር ትችያለሽ።"),
]
# The Amharic behind these app texts changed. Without a row, the server translates them again.
CHANGED = ("contact", "contactSub", "before.2", "editNote", "editClosed", "statusOnly", "lookBody", "lookLimited",
           "pinCaseNote", "nothingHeard", "tutorial")


def _replace(pairs: list[tuple[str, str]]) -> None:
    db = op.get_bind()
    for old, new in pairs:
        for table, column in (("knowledge_base_entries", "content"), ("faqs", "answer")):
            db.execute(sa.text(f"UPDATE {table} SET {column} = replace({column}, :old, :new)"), {"old": old, "new": new})


def upgrade() -> None:
    _replace(TEXTS)
    op.get_bind().execute(
        sa.text("DELETE FROM ui_texts WHERE key IN :keys").bindparams(sa.bindparam("keys", expanding=True)),
        {"keys": CHANGED})


def downgrade() -> None:
    _replace([(new, old) for old, new in TEXTS])
