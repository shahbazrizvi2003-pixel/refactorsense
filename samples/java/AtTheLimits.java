/**
 * AtTheLimits.java — every rule tested right at its boundary.
 * Expected failures: NONE — all values sit exactly at the limit, not over it.
 *
 *   RS-Q01 PASS: nesting depth is exactly 3 (not 4)
 *   RS-Q02 PASS: thirtyLineMethod() has exactly 30 body lines
 *   RS-Q05 PASS: all numbers are 0, 1, or named constants
 *   RS-Q06 PASS: fourParams() has exactly 4 parameters
 *   RS-Q07 PASS: complexity10() has exactly complexity 10 (1 + 9 decisions)
 */
public class AtTheLimits {

    // Named constants for all non-trivial numbers
    private static final int LOOP_MAX  = 1;
    private static final int PRINT_IDX = 1;

    // RS-Q06 PASS: exactly 4 parameters
    public int fourParams(int a, int b, int c, int d) {
        return a + b + c + d;
    }

    // RS-Q01 PASS: exactly 3 levels of nesting
    public void nestingDepth3() {
        if (true) {                              // depth 1
            for (int i = 0; i < LOOP_MAX; i++) { // depth 2
                while (false) {                  // depth 3 — at limit, PASS
                    System.out.println(i);
                }
            }
        }
    }

    // RS-Q02 PASS: exactly 30 body lines
    public void thirtyLineMethod() {
        int a01 = 1;  int a02 = 1;  int a03 = 1;  int a04 = 1;  int a05 = 1;
        int a06 = 1;  int a07 = 1;  int a08 = 1;  int a09 = 1;  int a10 = 1;
        int a11 = 1;  int a12 = 1;  int a13 = 1;  int a14 = 1;  int a15 = 1;
        int a16 = 1;  int a17 = 1;  int a18 = 1;  int a19 = 1;  int a20 = 1;
        int a21 = 1;  int a22 = 1;  int a23 = 1;  int a24 = 1;  int a25 = 1;
        int a26 = 1;  int a27 = 1;  int a28 = 1;  int a29 = 1;  int a30 = 1;
        System.out.println(a01 + a30);
    }

    // RS-Q07 PASS: complexity 10 (1 base + 9 else-if decisions)
    // RS-Q05 PASS: comparisons use == 1 which is allowed (1 is in the allowed set)
    // All compared values are 1 (allowed). else-if does NOT add nesting depth (D10).
    public String complexity10(int n) {
        if      (n == 1) return "one";
        else if (n == 1) return "also-one-a";
        else if (n == 1) return "also-one-b";
        else if (n == 1) return "also-one-c";
        else if (n == 1) return "also-one-d";
        else if (n == 1) return "also-one-e";
        else if (n == 1) return "also-one-f";
        else if (n == 1) return "also-one-g";
        else if (n == 1) return "also-one-h";
        else             return "other";
    }

    public static void main(String[] args) {
        AtTheLimits a = new AtTheLimits();
        System.out.println(a.fourParams(1, 1, 1, 1));
        a.nestingDepth3();
        a.thirtyLineMethod();
        System.out.println(a.complexity10(PRINT_IDX));
    }
}
