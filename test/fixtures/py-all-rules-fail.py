# All 8 Python rules fail in this file — mirrors bad.java

import os
import sys
import json        # PY-Q04: unused
import re          # PY-Q04: unused

# PY-Q06: 6 parameters
def add_student(name, marks, grade, subject, teacher, year):
    return {"name": name, "marks": marks, "subjects": [subject]}

# PY-Q07: complexity 11
def calculate_grade(marks):
    if   marks >= 90: return "A+"
    elif marks >= 80: return "A"
    elif marks >= 70: return "B+"
    elif marks >= 60: return "B"
    elif marks >= 55: return "C+"
    elif marks >= 50: return "C"
    elif marks >= 45: return "D+"
    elif marks >= 40: return "D"
    elif marks >= 33: return "E"
    elif marks >= 20: return "F"
    else:             return "F-"

# PY-Q02: > 30 lines, PY-P01: string concat, PY-Q01: depth 4, PY-Q05: magic numbers
def generate_report(students):
    report = ""
    failed = []
    for student in students:                            # depth 1
        name  = student["name"]
        marks = student["marks"]
        grade = calculate_grade(marks)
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
            report = report + grade + "\n"
    average = sum(s["marks"] for s in students) / 33   # PY-Q05: 33
    report = report + "Average: " + str(average) + "\n"
    report = report + "Failed:  " + str(len(failed))  + "\n"
    report = report + "---\n"
    report = report + "Pass mark: 33\n"
    report = report + "Total students: " + str(len(students)) + "\n"
    report = report + "Report generated\n"
    report = report + "Line 1\n"
    report = report + "Line 2\n"
    report = report + "Line 3\n"
    report = report + "Line 4\n"
    report = report + "Line 5\n"
    report = report + "Line 6\n"
    report = report + "Done\n"
    report = report + "End of report\n"  # 31st line — exceeds limit
    return report

# PY-Q03: bare except
def save_report(filename, content):
    try:
        with open(filename, "w") as f:
            f.write(content)
    except:
        pass

if __name__ == "__main__":
    students = [
        add_student("Ali",    45, "D+", "Math", "Mr. Khan", 2024),
        add_student("Sara",   78, "B+", "Math", "Mr. Khan", 2024),
        add_student("Ahmed",  29, "F",  "Math", "Mr. Khan", 2024),
        add_student("Fatima", 91, "A+", "Math", "Ms. Noor", 2024),
    ]
    report = generate_report(students)
    print(report)
    save_report("grades.txt", report)
