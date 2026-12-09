# PY-Q01 GOOD: nesting stays at or below 3

def process(data):
    for item in data:     # depth 1
        if item > 0:      # depth 2
            print(item)   # depth 2 — no deeper
