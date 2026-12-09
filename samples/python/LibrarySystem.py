import json        # PY-Q04: unused
import re          # PY-Q04: unused
from typing import List

"""
LibrarySystem.py — a realistic student assignment in Python.
Models a simple library with books and members.

Expected failures:
  PY-P01  report += str(book) in loop
  PY-Q02  generate_report() body > 30 lines
  PY-Q03  bare except in load_books()
  PY-Q04  json and re imported but never used
  PY-Q05  magic numbers: 7, 14, 500
  PY-Q06  add_book() has 5 parameters
"""


# PY-Q06: 5 parameters
def add_book(title, author, copies, isbn, genre):
    return {"title": title, "author": author, "copies": copies,
            "isbn": isbn, "genre": genre}


def add_member(name):
    return {"name": name}


# PY-Q02: > 30 lines, PY-P01: string concat, PY-Q05: magic numbers
def generate_report(books, members):
    report  = ""
    overdue = ""

    for i, book in enumerate(books):
        title  = book["title"]
        author = book["author"]
        copies = book["copies"]

        # PY-P01: string concat in loop
        report = report + "[" + str(i + 1) + "] " + title + " by " + author \
               + " — " + str(copies) + " copies\n"

        # PY-Q05: magic number 7 and 14
        if copies < 1:
            overdue = overdue + title + " overdue by 7 days\n"
        elif copies == 1:
            overdue = overdue + title + " due in 14 days\n"

    total_copies = sum(b["copies"] for b in books)

    # PY-Q05: magic number 500
    if total_copies > 500:
        report = report + "Large collection detected\n"

    report = report + "\n--- Summary ---\n"
    report = report + "Books  : " + str(len(books))   + "\n"
    report = report + "Members: " + str(len(members)) + "\n"
    report = report + "Copies : " + str(total_copies) + "\n"
    report = report + "\nOverdue:\n" + overdue
    return report


# PY-Q03: bare except
def load_books(filename):
    try:
        with open(filename) as f:
            return f.read()
    except:
        return ""


def main():
    books = [
        add_book("Clean Code",      "Robert Martin", 3, "978-0132350884", "Programming"),
        add_book("Pragmatic Prog.", "Hunt & Thomas", 2, "978-0135957059", "Programming"),
        add_book("Design Patterns", "Gang of Four",  1, "978-0201633610", "Programming"),
        add_book("Refactoring",     "Martin Fowler", 0, "978-0134757599", "Programming"),
    ]
    members = [{"name": "Ali"}, {"name": "Sara"}, {"name": "Ahmed"}]

    load_books("library.dat")
    print(generate_report(books, members))


if __name__ == "__main__":
    main()
