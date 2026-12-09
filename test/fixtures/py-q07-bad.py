# PY-Q07 BAD: cyclomatic complexity exceeds 10

def classify(n):
    if n < 0:
        return "negative"
    elif n < 10:
        return "tiny"
    elif n < 20:
        return "small"
    elif n < 30:
        return "medium-small"
    elif n < 40:
        return "medium"
    elif n < 50:
        return "medium-large"
    elif n < 60:
        return "large"
    elif n < 70:
        return "very large"
    elif n < 80:
        return "huge"
    elif n < 90:
        return "enormous"
    else:
        return "astronomical"
