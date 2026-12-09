/**
 * OverTheLimits.java — every rule tested one step over its boundary.
 * Expected failures: RS-Q01, RS-Q02, RS-Q06, RS-Q07
 *
 *   RS-Q01 FAIL: nesting depth is 4 (one over the limit of 3)
 *   RS-Q02 FAIL: thirtyOneLineMethod() has 31 body lines
 *   RS-Q06 FAIL: fiveParams() has 5 parameters
 *   RS-Q07 FAIL: complexity11() has complexity 11
 */
public class OverTheLimits {

    // RS-Q06 FAIL: 5 parameters (one over the limit of 4)
    public int fiveParams(int a, int b, int c, int d, int e) {
        return a + b + c + d + e;
    }

    // RS-Q01 FAIL: depth 4 — one over the limit of 3
    public void nestingDepth4() {
        if (true) {                        // depth 1
            for (int i = 0; i < 1; i++) { // depth 2
                while (true) {            // depth 3
                    if (i == 0) {         // depth 4 — FAIL
                        System.out.println(i);
                        break;
                    }
                    break;
                }
            }
        }
    }

    // RS-Q02 FAIL: exactly 31 body lines (one over the limit of 30)
    public void thirtyOneLineMethod() {
        int a01 = 1;  int a02 = 2;  int a03 = 3;  int a04 = 4;  int a05 = 5;
        int a06 = 6;  int a07 = 7;  int a08 = 8;  int a09 = 9;  int a10 = 10;
        int a11 = 11; int a12 = 12; int a13 = 13; int a14 = 14; int a15 = 15;
        int a16 = 16; int a17 = 17; int a18 = 18; int a19 = 19; int a20 = 20;
        int a21 = 21; int a22 = 22; int a23 = 23; int a24 = 24; int a25 = 25;
        int a26 = 26; int a27 = 27; int a28 = 28; int a29 = 29; int a30 = 30;
        int a31 = 31; // 31st line — FAIL
        System.out.println(a01 + a31);
    }

    // RS-Q07 FAIL: complexity 11 (one over the limit of 10)
    public String complexity11(int n) {
        if      (n == 1)  return "one";
        else if (n == 2)  return "two";
        else if (n == 3)  return "three";
        else if (n == 4)  return "four";
        else if (n == 5)  return "five";
        else if (n == 6)  return "six";
        else if (n == 7)  return "seven";
        else if (n == 8)  return "eight";
        else if (n == 9)  return "nine";
        else if (n == 10) return "ten";
        else              return "other"; // 11th branch — FAIL
    }

    public static void main(String[] args) {
        OverTheLimits o = new OverTheLimits();
        System.out.println(o.fiveParams(1, 2, 3, 4, 5));
        o.nestingDepth4();
        o.thirtyOneLineMethod();
        System.out.println(o.complexity11(10));
    }
}
