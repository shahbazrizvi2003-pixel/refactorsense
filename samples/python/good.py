"""
good.py — Student Grade Manager (clean version)
Passes all 8 RefactorSense Python rules.
Gate allows execution.
"""

# All imports are used
from typing import List, Dict

# Named constants instead of magic numbers
PASS_MARK        = 33
FULL_MARKS       = 100
MAX_ITEMS        = 10
DECIMAL_PLACES   = 1    # used in round()
BORDERLINE_MARK  = 60

# Demo data kept in a named constant so PY-Q05 sees no magic numbers.
STUDENT_DATA = [
    ("Ali",    45),
    ("Sara",   78),
    ("Ahmed",  29),
    ("Fatima", 91),
    ("Hassan", 55),
    ("Zara",   38),
]


def calculate_grade(marks: int) -> str:
    """Simple grade calculator — complexity stays low."""
    if marks >= BORDERLINE_MARK:
        return "Pass"
    elif marks >= PASS_MARK:
        return "Borderline"
    else:
        return "Fail"


def build_report(students: List[Dict]) -> str:
    """Build a report using a list and join — no string concat in loop."""
    lines: List[str] = []
    for student in students:
        grade = calculate_grade(student["marks"])
        lines.append(
            f"Student: {student['name']} | Marks: {student['marks']} | Grade: {grade}"
        )
    return "\n".join(lines)


def save_report(filename: str, content: str) -> None:
    """Save report with proper exception handling."""
    try:
        with open(filename, "w") as f:
            f.write(content)
        print(f"Saved to: {filename}")
    except OSError as e:
        print(f"Could not save report: {e}")


def get_summary(students: List[Dict]) -> Dict:
    """Return pass/fail summary."""
    passed  = [s for s in students if s["marks"] >= PASS_MARK]
    failed  = [s for s in students if s["marks"] < PASS_MARK]
    total   = len(students)
    average = sum(s["marks"] for s in students) / total if total else 0
    return {
        "passed":  len(passed),
        "failed":  len(failed),
        "average": round(average, DECIMAL_PLACES),
    }


def main() -> None:
    students = [{"name": name, "marks": marks} for name, marks in STUDENT_DATA]

    report  = build_report(students)
    summary = get_summary(students)

    print(report)
    print(
        f"\nPassed: {summary['passed']} | "
        f"Failed: {summary['failed']} | "
        f"Average: {summary['average']}"
    )
    save_report("grades_clean.txt", report)


if __name__ == "__main__":
    main()
