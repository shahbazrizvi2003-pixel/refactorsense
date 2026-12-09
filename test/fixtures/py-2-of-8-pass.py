"""
py-2-of-8-pass.py
2 of 8 Python rules pass. 6 rules fail:
  FAIL: PY-P01 (string concat in loop)
  FAIL: PY-Q01 (nesting depth 4)
  FAIL: PY-Q03 (bare except)
  FAIL: PY-Q04 (unused imports — json, re)
  FAIL: PY-Q05 (magic numbers)
  FAIL: PY-Q06 (6 parameters)
  PASS: PY-Q02, PY-Q07
"""

import os
import sys
import json    # PY-Q04: unused
import re      # PY-Q04: unused


# PY-Q06: 6 parameters
def add_student(name, marks, grade, subject, teacher, year):
    return {"name": name, "marks": marks, "subjects": [subject]}


def generate_report(students):
    report = ""
    failed = []

    for student in students:                            # depth 1
        name  = student["name"]
        marks = student["marks"]

        report = report + "Student: " + name + "\n"   # PY-P01

        if marks >= 33:                                # depth 2
            for subject in student.get("subjects", []):  # depth 3
                if subject == "Math":                  # depth 4 — PY-Q01
                    print("Math: " + name)
        else:
            if name not in failed:
                failed.append(name)
                report = report + name + " failed\n"  # PY-P01

        if marks > 50:                                 # PY-Q05: 50
            report = report + "pass\n"

    average = sum(s["marks"] for s in students) / 33   # PY-Q05: 33
    report = report + "Average: " + str(average) + "\n"
    return report


def save_report(filename, content):
    try:
        with open(filename, "w") as f:
            f.write(content)
    except:                                            # PY-Q03
        pass


def main():
    students = [
        add_student("Ali",    45, "D+", "Math", "Mr. Khan", 2024),
        add_student("Sara",   78, "B+", "Math", "Mr. Khan", 2024),
        add_student("Ahmed",  29, "F",  "Math", "Mr. Khan", 2024),
        add_student("Fatima", 91, "A+", "Math", "Ms. Noor", 2024),
    ]
    report = generate_report(students)
    print(report)
    print(f"CWD: {os.getcwd()}")
    save_report("grades.txt", report)


if __name__ == "__main__":
    main()
