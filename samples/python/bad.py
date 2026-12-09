import os
import sys
import json        # PY-Q04: never used
import re          # PY-Q04: never used

"""
bad.py — Student Grade Manager in Python
Fails all 8 RefactorSense Python rules.
Gate blocks execution.
"""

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


# PY-Q02: function > 30 lines
# PY-P01: string concat in loop
# PY-Q01: nesting depth 4
# PY-Q05: magic numbers
def generate_report(students):
    report = ""
    failed = []

    for student in students:                           # depth 1
        name  = student["name"]
        marks = student["marks"]
        grade = calculate_grade(marks)

        # PY-P01: string + inside loop
        report = report + "Student: " + name + " | Marks: " + str(marks) + " | Grade: " + grade + "\n"

        # PY-Q01: depth 4
        if marks >= 33:                                # depth 2
            for subject in student.get("subjects", []):  # depth 3
                if subject == "Math":                  # depth 4 — PY-Q01
                    print("Math student: " + name)

        else:
            if name not in failed:
                failed.append(name)
                report = report + name + " failed\n"  # PY-P01

        # PY-Q05: magic number 50
        if marks > 50:
            report = report + grade + "\n"

    # PY-Q05: magic number 33 and 100
    average    = sum(s["marks"] for s in students) / 33
    percentage = len([s for s in students if s["marks"] >= 33]) / 100

    report = report + "\n--- Summary ---\n"
    report = report + "Total   : " + str(len(students)) + "\n"
    report = report + "Passed  : " + str(len(students) - len(failed)) + "\n"
    report = report + "Failed  : " + str(len(failed)) + "\n"
    report = report + "Average : " + str(average) + "\n"
    report = report + "Pass %  : " + str(percentage * 100) + "\n"
    return report


# PY-Q03: bare except
def save_report(filename, content):
    try:
        with open(filename, "w") as f:
            f.write(content)
    except:
        pass   # PY-Q03: swallows ALL exceptions silently


if __name__ == "__main__":
    students = [
        add_student("Ali",    45, "D+", "Math", "Mr. Khan", 2024),
        add_student("Sara",   78, "B+", "Math", "Mr. Khan", 2024),
        add_student("Ahmed",  29, "F",  "Math", "Mr. Khan", 2024),
        add_student("Fatima", 91, "A+", "Math", "Ms. Noor", 2024),
        add_student("Hassan", 55, "C+", "Math", "Ms. Noor", 2024),
        add_student("Zara",   38, "E",  "Math", "Mr. Khan", 2024),
    ]
    report = generate_report(students)
    print(report)
    save_report("grades.txt", report)
