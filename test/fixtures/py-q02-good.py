# PY-Q02 GOOD: function is short and focused

def calculate_total(items):
    return sum(items)

def calculate_average(items):
    if not items:
        return 0
    return sum(items) / len(items)
