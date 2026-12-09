# PY-P01 GOOD: uses list + join — no string concat in loops

def build_report(items):
    lines = []
    for item in items:
        lines.append(str(item))   # correct: append to list
    return "\n".join(lines)       # join outside loop

def build_summary(names):
    return ", ".join(names)       # correct: join directly
