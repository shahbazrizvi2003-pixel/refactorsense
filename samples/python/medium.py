"""
medium.py — passes some rules, fails others.
Gate allows execution.

FAILS: PY-P01 (string concat in loop)
       PY-Q03 (bare except)
       PY-Q05 (magic numbers 30, 100)
PASSES: PY-Q01, PY-Q02, PY-Q04, PY-Q06, PY-Q07
"""

import os
import sys


def process_items(items):
    # PY-P01: string concat in loop
    result = ""
    for item in items:
        result = result + str(item) + ", "

    # PY-Q05: magic numbers 30 and 100
    if len(items) > 30:
        print("Too many items")

    percentage = len(items) / 100

    # PY-Q03: bare except
    try:
        value = int(items[0])
    except:
        value = 0

    return result, percentage, value


def main():
    data = list(range(10))
    result, pct, val = process_items(data)
    print(result)
    print(f"Percentage: {pct}")
    print(f"First value: {val}")
    print(f"CWD: {os.getcwd()}")
    print(f"Args: {sys.argv}")


if __name__ == "__main__":
    main()
