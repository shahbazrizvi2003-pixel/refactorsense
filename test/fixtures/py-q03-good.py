# PY-Q03 GOOD: specific exception types caught

def parse_number(text):
    try:
        return int(text)
    except ValueError as e:
        print(f"Invalid number: {e}")
        return 0

def read_file(path):
    try:
        with open(path) as f:
            return f.read()
    except OSError as e:
        print(f"Cannot read file: {e}")
        return ""
