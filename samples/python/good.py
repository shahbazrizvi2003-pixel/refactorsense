"""
good.py — Student Grade Manager (clean version)
Passes all 8 RefactorSense Python rules.
Gate allows execution.
"""

# All imports are used
from typing import List, Dict

# Named constants instead of magic numbers
PASS_MARK   = 33
FULL_MARKS  = 100
MAX_ITEMS   = 10


def calculate_grade(marks: int) -> str:
    """Simple grade calculator — complexity stays low."""
    if marks >= 60:
        return "Pass"
    elif marks >= 33:
        return "Borderline"
    else:
        return "Fail"


def build_report(students: List[Dict]) -> str:
    """Build a report using a list and join — no string concat in loop."""
    lines: List[str] = []
    for student in students:
        grade = calculate_grade(student["marks"])
        lines.append(f"Student: {student['name']} | Marks: {student['marks']} | Grade: {grade}")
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
    passed = [s for s in students if s["marks"] >= PASS_MARK]
    failed = [s for s in students if s["marks"] < PASS_MARK]
    average = sum(s["marks"] for s in students) / len(students) if students else 0
    return {"passed": len(passed), "failed": len(failed), "average": round(average, 1)}


def main() -> None:
    students = [
        {"name": "Ali",    "marks": 45},
        {"name": "Sara",   "marks": 78},
        {"name": "Ahmed",  "marks": 29},
        {"name": "Fatima", "marks": 91},
        {"name": "Hassan", "marks": 55},
        {"name": "Zara",   "marks": 38},
    ]

    report  = build_report(students)
    summary = get_summary(students)

    print(report)
    print(f"\nPassed: {summary['passed']} | Failed: {summary['failed']} | Average: {summary['average']}")

    save_report("grades_clean.txt", report)


if __name__ == "__main__":
    main()
