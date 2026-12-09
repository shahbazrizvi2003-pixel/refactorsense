"""
TrapFalseAlarms.py — tests for false alarms in Python rules.
Expected failures: NONE — every rule must pass on this file.

If any rule flags this file, that is a real bug in the rule.

Traps:
  += on a number in a loop              — PY-P01 must NOT flag (only strings)
  numbers in ALL_CAPS constants         — PY-Q05 must NOT flag
  0, 1, -1 anywhere                     — PY-Q05 must NOT flag
  number in a function default argument — PY-Q05 must NOT flag (default args)
  specific except clause                — PY-Q03 must NOT flag
  self parameter                        — PY-Q06 must NOT count self
"""

import os
import sys

# All magic numbers in named constants — PY-Q05 must NOT flag these
MAX_SIZE   = 100
MIN_SCORE  = 50
HALF_RATIO = 0.5
DAYS_YEAR  = 365


class Counter:
    """Demonstrates that self is not counted as a parameter."""

    def __init__(self, start: int = 0) -> None:
        # default arg 0 is allowed — PY-Q05 must NOT flag
        self.value = start

    def add(self, a: int, b: int, c: int) -> int:
        # self + 3 real params = 4 total, but self is excluded → 3 ≤ 4, must PASS
        return self.value + a + b + c


def process_numbers(items: list) -> int:
    """Numeric += in a loop — PY-P01 must NOT flag."""
    total = 0
    for item in items:
        total += item       # integer += — NOT a string concat
    if total == 0:
        return -1           # -1 is allowed
    if total == 1:
        return 1            # 1 is allowed
    return total


def safe_read(path: str) -> str:
    """Specific except clause — PY-Q03 must NOT flag."""
    try:
        with open(path) as f:
            return f.read()
    except OSError as e:    # named exception type — not bare except
        print(f"Read error: {e}")
        return ""


def compute_threshold() -> float:
    """Uses named constants only — PY-Q05 must NOT flag."""
    return MIN_SCORE * HALF_RATIO


def main() -> None:
    counter = Counter(start=0)
    result  = counter.add(1, 2, 3)

    items = list(range(MAX_SIZE))
    total = process_numbers(items)

    content   = safe_read("data.txt")
    threshold = compute_threshold()
    year_days = DAYS_YEAR

    print(f"CWD: {os.getcwd()}")
    print(f"Python: {sys.version}")
    print(f"result={result} total={total}")
    print(f"threshold={threshold} days={year_days}")
    print(f"content length: {len(content)}")


if __name__ == "__main__":
    main()
