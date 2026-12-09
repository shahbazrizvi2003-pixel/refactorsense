# PY-P01 BAD: string concatenation inside loops
# RefactorSense should flag both violations

def build_report(items):
    result = ""
    for item in items:
        result = result + str(item) + "\n"   # PY-P01: + in loop
    return result

def build_summary(names):
    summary = ""
    for name in names:
        summary += name + ", "              # PY-P01: += in loop
    return summary
