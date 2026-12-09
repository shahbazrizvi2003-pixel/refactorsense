# PY-Q01 BAD: nesting depth exceeds 3

def process(data):
    for item in data:          # depth 1
        if item > 0:           # depth 2
            for sub in item:   # depth 3
                if sub > 1:    # depth 4 — PY-Q01 violation
                    print(sub)
