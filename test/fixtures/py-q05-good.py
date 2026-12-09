# PY-Q05 GOOD: named constants used instead of magic numbers

PASS_MARK   = 90
FAIL_MARK   = 50
TIMEOUT     = 30
MAX_RETRIES = 5

def calculate(marks):
    if marks >= PASS_MARK:
        return "A+"
    if marks >= FAIL_MARK:
        return "Pass"
    return str(TIMEOUT * MAX_RETRIES)
