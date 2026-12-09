# All 8 Python rules pass in this file

from typing import List, Dict

PASS_MARK      = 33
FULL_MARKS     = 100
DECIMAL_PLACES = 1


def calculate_grade(marks: int) -> str:
    if marks >= 60:
        return "Pass"
    elif marks >= PASS_MARK:
        return "Borderline"
    else:
        return "Fail"


def build_report(students: List[Dict]) -> str:
    lines: List[str] = []
    for student in students:
        grade = calculate_grade(student["marks"])
        lines.append(f"{student['name']}: {student['marks']} ({grade})")
    return "\n".join(lines)


def get_summary(students: List[Dict]) -> Dict:
    passed  = [s for s in students if s["marks"] >= PASS_MARK]
    failed  = [s for s in students if s["marks"] < PASS_MARK]
    average = sum(s["marks"] for s in students) / len(students) if students else 0
    return {"passed": len(passed), "failed": len(failed), "average": round(average, DECIMAL_PLACES)}


def save_report(filename: str, content: str) -> None:
    try:
        with open(filename, "w") as f:
            f.write(content)
    except OSError as e:
        print(f"Save failed: {e}")


def main() -> None:
    students = [
        {"name": "Ali",    "marks": 45},
        {"name": "Sara",   "marks": 78},
        {"name": "Ahmed",  "marks": 29},
        {"name": "Fatima", "marks": 91},
    ]
    report  = build_report(students)
    summary = get_summary(students)
    print(report)
    print(summary)
    save_report("grades.txt", report)


if __name__ == "__main__":
    main()
