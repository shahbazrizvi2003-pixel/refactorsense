"""
TrapFalseAlarms.py — tests for false alarms in Python rules.
Expected failures: NONE — every rule must pass on this file.

If any rule flags this file, that is a real bug in the rule.

Traps:
  += on a number in a loop              — PY-P01 must NOT flag (only strings)
  number in a function default argument — PY-Q05 must NOT flag
  numbers in ALL_CAPS constants         — PY-Q05 must NOT flag
  0, 1, -1 anywhere                     — PY-Q05 must NOT flag
  specific except clause                — PY-Q03 must NOT flag
  self parameter                        — PY-Q06 must NOT count self
"""

import os
import sys

MAX_SIZE  = 100
MIN_SCORE = 50
HALF      = 0.5
DAYS      = 365


class Counter:

    def __init__(self, start: int = 0) -> None:  # default arg 0 — must NOT flag
        self.value = start

    # self counts as 1 — only 3 real params — must NOT flag PY-Q06
    def add(self, a: int, b: int, c: int) -> int:
        return self.value + a + b + c


def process(items: list) -> int:
    total = 0
    for item in items:
        total += item           # numeric += — NOT a string concat violation

    # 0 and 1 are allowed anywhere
    if total == 0:
        return -1
    if total == 1:
        return 1

    return total


def safe_read(path: str) -> str:
    try:
        with open(path) as f:
            return f.read()
    except OSError as e:        # specific exception — PY-Q03 must NOT flag
        print(f"Read error: {e}")
        return ""


def main() -> None:
    c = Counter(start=0)        # default arg — must NOT flag PY-Q05
    result = c.add(1, 2, 3)

    items = list(range(MAX_SIZE))
    total = process(items)

    content = safe_read("data.txt")

    # Named constants used — must NOT flag PY-Q05
    threshold = MIN_SCORE * HALF
    year_days = DAYS

    print(f"result={result} total={total} threshold={threshold} days={year_days}")
    print(f"CWD: {os.getcwd()} Python: {sys.version}")
    print(f"content length: {len(content)}")


if __name__ == "__main__":
    main()
