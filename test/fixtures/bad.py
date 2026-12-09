import os
import sys
import json        # unused — PY-Q04
import re          # unused — PY-Q04

# PY-Q05: magic numbers
TIMEOUT = 30

# PY-Q06: 6 parameters
def add_student(name, marks, grade, subject, teacher, year):
    return {"name": name, "marks": marks}

# PY-Q07: complexity > 10
def calculate_grade(marks):
    if marks >= 90:
        return "A+"
    elif marks >= 80:
        return "A"
    elif marks >= 70:
        return "B+"
    elif marks >= 60:
        return "B"
    elif marks >= 55:
        return "C+"
    elif marks >= 50:
        return "C"
    elif marks >= 45:
        return "D+"
    elif marks >= 40:
        return "D"
    elif marks >= 33:
        return "E"
    elif marks >= 20:
        return "F"
    else:
        return "F-"

# PY-Q02: function > 30 lines
# PY-P01: string concat in loop
# PY-Q01: nesting > 3
# PY-Q05: magic numbers 100, 50, 33
def generate_report(students):
    report = ""
    failed = []

    for student in students:
        name  = student["name"]
        marks = student["marks"]
        grade = calculate_grade(marks)

        # PY-P01: string concatenation inside loop
        report = report + "Student: " + name + " Marks: " + str(marks) + "\n"

        # PY-Q01: nesting depth 4
        if marks >= 33:                              # depth 1
            for subject in student.get("subjects", []):  # depth 2
                if subject == "Math":                # depth 3
                    while marks > 100:               # depth 4 — PY-Q01
                        marks -= 1

        else:
            if name not in failed:                   # depth 1
                failed.append(name)
                report = report + name + " failed\n" # PY-P01

        # PY-Q05: magic number 50
        if marks > 50:
            report = report + grade + "\n"

    # PY-Q05: magic number 33
    average = sum(s["marks"] for s in students) / 33

    report = report + "Average: " + str(average) + "\n"
    report = report + "Failed: "  + str(len(failed)) + "\n"
    return report

# PY-Q03: bare except
def save_report(filename, content):
    try:
        with open(filename, "w") as f:
            f.write(content)
    except:
        pass   # PY-Q03: bare except — swallows all errors silently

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
