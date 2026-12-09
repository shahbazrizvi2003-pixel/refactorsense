# PY-Q05 BAD: magic numbers used directly

def calculate(marks):
    if marks >= 90:        # PY-Q05: magic number 90
        return "A+"
    if marks >= 50:        # PY-Q05: magic number 50
        return "Pass"
    timeout = 30           # PY-Q05: magic number 30
    retries = 5            # PY-Q05: magic number 5
    return str(timeout * retries)
