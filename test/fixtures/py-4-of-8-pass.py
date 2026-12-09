"""
py-4-of-8-pass.py
4 of 8 Python rules pass. 4 rules fail:
  FAIL: PY-P01 (string concat in loop)
  FAIL: PY-Q03 (bare except)
  FAIL: PY-Q05 (magic numbers — 100, 50, 30)
  FAIL: PY-Q06 (6 parameters)
  PASS: PY-Q01, PY-Q02, PY-Q04, PY-Q07
"""

import os
import sys


# PY-Q06: 6 parameters
def add_student(name, marks, grade, subject, teacher, year):
    return {"name": name, "marks": marks}


def build_report(students):
    report = ""
    for student in students:
        report = report + student["name"] + "\n"   # PY-P01

    # PY-Q05: magic numbers
    if len(students) > 30:
        print("Too many")

    percentage = len(students) / 100               # PY-Q05
    threshold = 50                                 # PY-Q05
    return report, percentage, threshold


def safe_read(path):
    try:
        with open(path) as f:
            return f.read()
    except:                                        # PY-Q03
        return ""


def main():
    students = [
        add_student("Ali",  45, "D+", "Math", "Mr. Khan", 2024),
        add_student("Sara", 78, "B+", "Math", "Mr. Khan", 2024),
    ]
    report, pct, threshold = build_report(students)
    print(report)
    print(f"CWD: {os.getcwd()}")
    print(f"Args: {sys.argv}")


if __name__ == "__main__":
    main()
