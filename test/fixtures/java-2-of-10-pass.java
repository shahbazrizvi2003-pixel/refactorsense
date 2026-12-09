import java.util.List;
import java.util.ArrayList;
import java.io.IOException;        // RS-Q04: unused
import java.io.FileNotFoundException; // RS-Q04: unused

/**
 * java-2-of-10-pass.java
 * 2 of 10 rules pass. 8 rules fail:
 *   FAIL: RS-P01 (string concat in loop)
 *   FAIL: RS-P02 (contains in loop)
 *   FAIL: RS-P03 (autoboxing in loop)
 *   FAIL: RS-Q01 (nesting depth 4)
 *   FAIL: RS-Q03 (empty catch)
 *   FAIL: RS-Q04 (unused imports)
 *   FAIL: RS-Q05 (magic numbers)
 *   FAIL: RS-Q06 (6 parameters)
 *   PASS: RS-Q02, RS-Q07
 */
public class java_2_of_10_pass {

    // RS-Q06: 6 parameters
    public int add(int a, int b, int c, int d, int e, int f) {
        return a + b + c + d + e + f;
    }

    public static void main(String[] args) {

        // RS-Q05: magic numbers
        int limit = 100;
        int retries = 5;

        // RS-P01: string concat in loop
        String log = "";
        for (int i = 0; i < 10; i++) {
            log = log + "step " + i + "\n";
        }

        // RS-P02: contains in loop
        List<String> names = new ArrayList<>();
        List<String> found = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            if (found.contains(names.get(i))) {    // RS-P02
                System.out.println("dup");
            }
        }

        // RS-P03: autoboxing in loop
        Integer total = 0;
        for (int i = 0; i < retries; i++) {
            total = total + i;                      // RS-P03

            // RS-Q01: nesting depth 4
            if (i > 2) {                           // depth 1
                for (int j = 0; j < 3; j++) {     // depth 2
                    while (j > 0) {                // depth 3
                        if (j == 1) {              // depth 4
                            System.out.println(j);
                        }
                    }
                }
            }
        }

        // RS-Q03: empty catch
        try {
            int x = Integer.parseInt("oops");
        } catch (Exception e) {
        }

        // extra lines to push method over 30 lines for RS-Q02
        int v01 = 1; int v02 = 2; int v03 = 3; int v04 = 4; int v05 = 5;
        int v06 = 6; int v07 = 7; int v08 = 8; int v09 = 9; int v10 = 10;
        int v11 = 11; int v12 = 12; int v13 = 13; int v14 = 14; int v15 = 15;

        System.out.println(log + limit + total + v01 + v15);
    }
}
