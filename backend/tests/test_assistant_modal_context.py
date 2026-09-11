"""Regression tests for the Payroll Assistant's "viewed submission" context
-- the fix behind SubmissionDetailModal + ViewedSubmissionContext on the
frontend.

Bug this covers: the assistant answered from a department's CURRENT
submission even when the person had a specific SUPERSEDED version open in
SubmissionDetailModal (e.g. "Finance - Version 1 - superseded"), because
opening that modal never changes the URL and nothing told the assistant
which submission was actually on screen. The frontend half of the fix
(ViewedSubmissionContext) can't be exercised from a backend test, but the
backend guarantee it depends on can: build_context()/answer() must honour
an explicit submission_id for a submitter's OWN department even when that
submission is not the current one, and must still fall back to the current
submission when no submission_id is given at all (the "general question"
case). These tests lock in both directions plus the safety net that ties
them together: they must never return the same numbers for both.

Uses a throwaway local SQLite file only. Never touches Supabase.
Run directly: `python backend/tests/test_assistant_modal_context.py`
"""
import os
import sys
import tempfile

_THIS_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.dirname(_THIS_DIR)
sys.path.insert(0, _BACKEND_DIR)

_DB_PATH = os.path.join(tempfile.gettempdir(), "payroll_assistant_modal_context_test.db")
if os.path.exists(_DB_PATH):
    os.remove(_DB_PATH)
os.environ["DATABASE_URL"] = f"sqlite:///{_DB_PATH}"
os.environ["GROQ_API_KEY"] = ""
os.environ["ANTHROPIC_API_KEY"] = ""
os.environ["LLM_PROVIDER"] = ""

from app.database import Base, engine, SessionLocal  # noqa: E402
from app import models as m  # noqa: E402
from app import assistant_service  # noqa: E402

Base.metadata.create_all(engine)
db = SessionLocal()

failures = []


def check(name, cond):
    print(f"[{'PASS' if cond else 'FAIL'}] {name}")
    if not cond:
        failures.append(name)


# --- Seed: Finance with a superseded v1 beneath a current v2, same shape --
# as the real seed.py fixture this bug was reported against (150 vs 142
# rows, version 1 vs version 2) -- different-enough row counts that a test
# assertion can never pass by accident if the wrong submission is picked.

finance = m.Department(name="Finance", contact_email="finance@company.com")
db.add(finance)
db.flush()

cycle = m.Cycle(label="August 2026", cutoff_date="2026-08-24", is_current=True)
db.add(cycle)
db.flush()

submitter = m.User(
    email="a.mensah@company.com", name="A. Mensah", initials="AM",
    role=m.Role.submitter, password_hash="x", department_id=finance.id,
)
db.add(submitter)
db.flush()

sub_v1 = m.Submission(
    cycle_id=cycle.id, department_id=finance.id, version=1, is_current=False,
    row_count=150, status=m.SubmissionStatus.needs_review,
    last_activity="Uploaded 09:12", filename="finance_aug_v1.xlsx",
)
db.add(sub_v1)
db.flush()
sub_v2 = m.Submission(
    cycle_id=cycle.id, department_id=finance.id, version=2, is_current=True,
    row_count=142, status=m.SubmissionStatus.needs_review,
    last_activity="Resubmitted 09:41", filename="finance_aug.xlsx",
)
db.add(sub_v2)
db.flush()

# One exception on each version, with text unique enough that a reply can
# only mention it if it actually looked at that specific submission -- a
# stronger, more realistic check than a row-count number, since the
# deterministic mock's reply text for an issue-type question is built
# straight from ctx["exceptions"], not from row_count.
row_v1 = m.SubmissionRow(submission_id=sub_v1.id, row_index=1, staff_id="F9001",
                          full_name="Old Version Person", overtime_hours=10,
                          basic_pay=2000, allowances=50)
db.add(row_v1)
db.flush()
exc_v1 = m.Exception(
    submission_id=sub_v1.id, row_id=row_v1.id, row_label="Row 1", field="staff_id",
    severity=m.ExceptionSeverity.high, source=m.ExceptionSource.rule,
    issue_text="Staff ID F9001 is not on the employee record", submitted_value="F9001",
    status=m.ExceptionStatus.open,
)
db.add(exc_v1)

row_v2 = m.SubmissionRow(submission_id=sub_v2.id, row_index=1, staff_id="F9002",
                          full_name="Current Version Person", overtime_hours=45,
                          basic_pay=2100, allowances=60)
db.add(row_v2)
db.flush()
exc_v2 = m.Exception(
    submission_id=sub_v2.id, row_id=row_v2.id, row_label="Row 1", field="overtime_hours",
    severity=m.ExceptionSeverity.med, source=m.ExceptionSource.ai,
    issue_text="Overtime looks unusual for this employee", submitted_value="45", usual_value="12",
    ai_explanation="Overtime of 45h is well above this employee's usual average.",
    recommended_action="Query the department before approval.",
    status=m.ExceptionStatus.open,
)
db.add(exc_v2)
db.commit()


def ask(user, message, submission_id=None):
    return assistant_service.answer(db, user, message, submission_id=submission_id)["reply"]


# --- General question, no modal open: falls back to the CURRENT submission -

ctx_general = assistant_service.build_context(db, submitter)
check("No submission_id given: context resolves to the CURRENT submission (v2, 142 rows)",
      ctx_general.get("submission", {}).get("row_count") == 142)
check("No submission_id given: context version is 2, not the superseded 1",
      ctx_general.get("submission", {}).get("version") == 2)

reply_general = ask(submitter, "What is the issue?")
check("'What is the issue?' (no modal open) surfaces the CURRENT submission's exception (F9002)",
      "F9002" in reply_general)
check("'What is the issue?' (no modal open) does not mention the superseded version's exception (F9001)",
      "F9001" not in reply_general)

# --- Contextual question while the SUPERSEDED submission's modal is open --
# (submission_id passed the same way FloatingAssistant now passes
# viewedSubmissionId when SubmissionDetailModal is open on top of the page)

ctx_modal = assistant_service.build_context(db, submitter, submission_id=sub_v1.id)
check("Modal open on superseded v1: context resolves to v1 specifically (150 rows)",
      ctx_modal.get("submission", {}).get("row_count") == 150)
check("Modal open on superseded v1: context version is 1, not silently upgraded to current (2)",
      ctx_modal.get("submission", {}).get("version") == 1)

reply_modal = ask(submitter, "What is the issue?", submission_id=sub_v1.id)
check("'What is the issue?' (modal on v1) surfaces v1's OWN exception (F9001)",
      "F9001" in reply_modal)
check("'What is the issue?' (modal on v1) does not leak the current submission's exception (F9002)",
      "F9002" not in reply_modal)

# --- The two must never be confused with each other -------------------------

check("General and modal-scoped answers are never identical (proves the id is actually honoured)",
      reply_general != reply_modal)

# --- Modal open on the CURRENT submission still resolves correctly too -----
# (e.g. clicking "View current submission" on Status.tsx) -- same code path,
# just confirming it isn't only the superseded id that works.

ctx_current_modal = assistant_service.build_context(db, submitter, submission_id=sub_v2.id)
check("Modal open on the current submission (v2) still resolves to 142 rows, version 2",
      ctx_current_modal.get("submission", {}).get("row_count") == 142
      and ctx_current_modal.get("submission", {}).get("version") == 2)

print()
db.close()
engine.dispose()
try:
    if os.path.exists(_DB_PATH):
        os.remove(_DB_PATH)
except PermissionError:
    pass

if failures:
    print(f"{len(failures)} FAILURE(S): {failures}")
    sys.exit(1)
print("All assistant modal-context regression tests passed.")
