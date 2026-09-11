"""Regression tests for the Payroll Assistant's status-label and internal-id
presentation cleanup.

Bug this covers: a live-model reply exposed a raw database enum value
("...currently marked needs_review") and, separately, _strip_internal_ids()
left malformed punctuation behind when the id it removed had been sitting
inside a parenthetical aside -- "(submission ID 20)" lost its number and
closing paren but kept the now-orphaned opening one: "(submission is
currently marked needs_review."

Both functions under test are pure string transforms with no DB or network
dependency, but this file still sets DATABASE_URL/*_API_KEY the same way
test_assistant_context.py does before importing anything from `app`, so
importing assistant_service (which imports the rest of the app package)
can never accidentally reach a real database or a live provider.

Run directly: `python backend/tests/test_status_presentation.py`
"""
import os
import sys

_THIS_DIR = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.dirname(_THIS_DIR)
sys.path.insert(0, _BACKEND_DIR)

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ["GROQ_API_KEY"] = ""
os.environ["ANTHROPIC_API_KEY"] = ""
os.environ["LLM_PROVIDER"] = ""

from app.assistant_service import _strip_internal_ids, _humanize_statuses, STATUS_LABELS  # noqa: E402

failures = []


def check(name, cond):
    print(f"[{'PASS' if cond else 'FAIL'}] {name}")
    if not cond:
        failures.append(name)


# --- _strip_internal_ids: the exact bug-report shape -----------------------

reply = _strip_internal_ids(
    "Your submission for Finance (submission ID 20) is currently marked needs_review."
)
check("Parenthetical id aside is removed whole, no orphaned '('", "(" not in reply)
check("No orphaned ')' either", ")" not in reply)
check("Sentence still reads as a real sentence",
      reply == "Your submission for Finance is currently marked needs_review.")

# --- _strip_internal_ids: other id-removal sentence shapes -----------------

check("Inline id, no parens: 'submission #3' -> 'submission'",
      _strip_internal_ids("Refer to submission #3 for details.")
      == "Refer to submission for details.")

check("snake_case + equals, no parens: 'exception_id=12'",
      _strip_internal_ids("See exception_id=12 for the full record.")
      == "See exception for the full record.")

check("Bare inline number, no keyword: 'on submission 4'",
      _strip_internal_ids("The issue is on submission 4 this cycle.")
      == "The issue is on submission this cycle.")

check("Parenthetical with 'no.' keyword: '(exception no. 7)' removed whole",
      _strip_internal_ids("This came from (exception no. 7) originally.")
      == "This came from originally.")

check("Parenthetical id aside immediately before a period leaves no stray space",
      _strip_internal_ids("Everything is fine (submission ID 20).")
      == "Everything is fine.")

check("Multiple ids in one sentence, mixed shapes",
      _strip_internal_ids("Compare submission #3 with (exception ID 9) now.")
      == "Compare submission with now.")

check("'database' keyword also handled",
      _strip_internal_ids("Logged in (database ID 5) for audit.")
      == "Logged in for audit.")

check("No internal ids present: sentence is untouched",
      _strip_internal_ids("Everything looks fine, no changes needed.")
      == "Everything looks fine, no changes needed.")

check("User-facing identifiers are never touched: Row label",
      "Row 214" in _strip_internal_ids("Check Row 214 for the overtime figure."))

check("User-facing identifiers are never touched: Staff ID",
      "Staff ID F2004" in _strip_internal_ids("Staff ID F2004 is not on record."))

# --- _humanize_statuses -----------------------------------------------------

check("needs_review -> Needs Review",
      _humanize_statuses("Your submission is currently marked needs_review.")
      == "Your submission is currently marked Needs Review.")

check("query_sent -> Query Sent",
      _humanize_statuses("Status: query_sent") == "Status: Query Sent")

check("not_submitted -> Not Submitted",
      _humanize_statuses("Marketing is not_submitted for this cycle.")
      == "Marketing is Not Submitted for this cycle.")

check("query_open and query_answered both convert in the same sentence",
      _humanize_statuses("Was query_open, now query_answered.")
      == "Was Query Open, now Query Answered.")

check("Ordinary English words that happen to equal a single-word status are left alone",
      _humanize_statuses("The document was sent and later approved by the team.")
      == "The document was sent and later approved by the team.")

check("Case-insensitive match still produces the canonical label",
      _humanize_statuses("Marked NEEDS_REVIEW today.") == "Marked Needs Review today.")

check("Every STATUS_LABELS value is itself already clean Title Case (no stray underscores)",
      all("_" not in v for v in STATUS_LABELS.values()))

# --- Combined: both fixes together, matching the reported bug end-to-end ---

combined = _humanize_statuses(_strip_internal_ids(
    "Your submission for Finance (submission ID 20) is currently marked needs_review."
))
check("Combined pipeline produces a clean, grammatical sentence with a human status label",
      combined == "Your submission for Finance is currently marked Needs Review.")

print()
if failures:
    print(f"{len(failures)} FAILURE(S): {failures}")
    sys.exit(1)
print("All status-presentation regression tests passed.")
