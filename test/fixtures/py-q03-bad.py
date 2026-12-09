# PY-Q03 BAD: bare except clauses

def parse_number(text):
    try:
        return int(text)
    except:                 # PY-Q03: catches everything silently
        return 0

def read_file(path):
    try:
        with open(path) as f:
            return f.read()
    except:                 # PY-Q03: another bare except
        return ""
