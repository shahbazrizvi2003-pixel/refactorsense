# All 8 Python rules pass in this file

from typing import List, Dict

PASS_MARK       = 33
BORDERLINE_MARK = 60
FULL_MARKS      = 100
DECIMAL_PLACES  = 1

# Demo data in a named constant so PY-Q05 sees no magic numbers.
STUDENT_DATA = [
    ("Ali",    45),
    ("Sara",   78),
    ("Ahmed",  29),
    ("Fatima", 91),
]


def calculate_grade(marks: int) -> str:
    if marks >= BORDERLINE_MARK:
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
    students = [{"name": name, "marks": marks} for name, marks in STUDENT_DATA]
    report  = build_report(students)
    summary = get_summary(students)
    print(report)
    print(summary)
    save_report("grades.txt", report)


if __name__ == "__main__":
    main()
