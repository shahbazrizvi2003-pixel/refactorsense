"""
OverTheLimits.py — every Python rule tested one step over its boundary.
Expected failures: PY-Q01, PY-Q02, PY-Q06, PY-Q07

  PY-Q01 FAIL: nesting depth 4 (one over limit of 3)
  PY-Q02 FAIL: thirty_one_line_function() has 31 body lines
  PY-Q06 FAIL: five_params() has 5 parameters
  PY-Q07 FAIL: complexity_11() has complexity 11
"""


def five_params(a, b, c, d, e):   # 5 params — FAIL (one over limit of 4)
    return a + b + c + d + e


def nesting_depth_4():
    if True:                       # depth 1
        for i in range(1):         # depth 2
            while True:            # depth 3
                if i == 0:         # depth 4 — FAIL
                    print(i)
                    break
                break


def thirty_one_line_function():    # 31 lines — FAIL
    a01 = 1;  a02 = 2;  a03 = 3;  a04 = 4;  a05 = 5
    a06 = 6;  a07 = 7;  a08 = 8;  a09 = 9;  a10 = 10
    a11 = 11; a12 = 12; a13 = 13; a14 = 14; a15 = 15
    a16 = 16; a17 = 17; a18 = 18; a19 = 19; a20 = 20
    a21 = 21; a22 = 22; a23 = 23; a24 = 24; a25 = 25
    a26 = 26; a27 = 27; a28 = 28; a29 = 29; a30 = 30
    a31 = 31  # 31st line — FAIL
    print(a01 + a31)


def complexity_11(n):              # 1 base + 10 decisions = 11 — FAIL
    if   n == 1:  return "one"
    elif n == 2:  return "two"
    elif n == 3:  return "three"
    elif n == 4:  return "four"
    elif n == 5:  return "five"
    elif n == 6:  return "six"
    elif n == 7:  return "seven"
    elif n == 8:  return "eight"
    elif n == 9:  return "nine"
    elif n == 10: return "ten"
    else:         return "other"   # 11th branch — FAIL


if __name__ == "__main__":
    print(five_params(1, 2, 3, 4, 5))
    nesting_depth_4()
    thirty_one_line_function()
    print(complexity_11(10))
