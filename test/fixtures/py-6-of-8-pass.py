"""
py-6-of-8-pass.py
6 of 8 Python rules pass. 2 rules fail:
  FAIL: PY-P01 (string concat in loop)
  FAIL: PY-Q03 (bare except)
  PASS: PY-Q01, PY-Q02, PY-Q04, PY-Q05, PY-Q06, PY-Q07
"""

import os
import sys


ITEM_COUNT = 10

def build_log(items):
    log = ""
    for item in items:
        log = log + str(item) + "\n"   # PY-P01: string concat in loop
    return log


def safe_parse(text):
    try:
        return int(text)
    except:                            # PY-Q03: bare except
        return 0


def main():
    items = list(range(ITEM_COUNT))
    log = build_log(items)
    value = safe_parse("42")
    print(log)
    print(f"Value: {value}")
    print(f"CWD: {os.getcwd()}")
    print(f"Args: {sys.argv}")


if __name__ == "__main__":
    main()
