"""
AtTheLimits.py — every Python rule tested right at its boundary.
Expected failures: NONE — all values sit exactly at the limit, not over it.

  PY-Q01 PASS: nesting depth exactly 3
  PY-Q02 PASS: function body exactly 30 lines
  PY-Q06 PASS: exactly 4 parameters (excluding self)
  PY-Q07 PASS: exactly complexity 10
"""


def four_params(a, b, c, d):   # exactly 4 — must PASS
    return a + b + c + d


def nesting_depth_3():
    if True:                   # depth 1
        for i in range(1):     # depth 2
            while False:       # depth 3 — exactly at limit, must PASS
                print(i)


def thirty_line_function():    # body must be exactly 30 lines
    a01 = 1;  a02 = 2;  a03 = 3;  a04 = 4;  a05 = 5
    a06 = 6;  a07 = 7;  a08 = 8;  a09 = 9;  a10 = 10
    a11 = 11; a12 = 12; a13 = 13; a14 = 14; a15 = 15
    a16 = 16; a17 = 17; a18 = 18; a19 = 19; a20 = 20
    a21 = 21; a22 = 22; a23 = 23; a24 = 24; a25 = 25
    a26 = 26; a27 = 27; a28 = 28; a29 = 29; a30 = 30
    print(a01 + a30)


def complexity_10(n):          # 1 base + 9 decisions = 10 — must PASS
    if   n == 1: return "one"
    elif n == 2: return "two"
    elif n == 3: return "three"
    elif n == 4: return "four"
    elif n == 5: return "five"
    elif n == 6: return "six"
    elif n == 7: return "seven"
    elif n == 8: return "eight"
    elif n == 9: return "nine"
    else:        return "other"


if __name__ == "__main__":
    print(four_params(1, 2, 3, 4))
    nesting_depth_3()
    thirty_line_function()
    print(complexity_10(5))
