# PY-Q07 GOOD: low cyclomatic complexity

def classify(n):
    if n < 0:
        return "negative"
    elif n < 10:
        return "small"
    elif n < 100:
        return "medium"
    else:
        return "large"
