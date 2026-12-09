import java.util.ArrayList;
import java.util.List;
import java.io.IOException;        // RS-Q04: unused
import java.io.FileNotFoundException; // RS-Q04: unused

/**
 * bad.java — fails all 10 RefactorSense Java rules.
 * Gate blocks execution (0 of 10 passed).
 */
public class bad {

    // RS-Q06: 6 parameters
    public int calculate(int a, int b, int c, int d, int e, int f) {
        return a + b + c + d + e + f;
    }

    // RS-Q07: complexity > 10
    // RS-Q02: method > 30 lines
    // RS-P01, RS-P02, RS-P03, RS-Q01, RS-Q05 all inside main
    public static void main(String[] args) {

        // RS-Q05: magic numbers
        int speed = 120;
        int limit = 999;

        // RS-P01: string concat in loop
        String report = "";
        for (int i = 0; i < 10; i++) {
            report = report + "line " + i + "\n";
        }

        // RS-P02: contains() in loop
        List<String> names = new ArrayList<>();
        List<String> found = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            if (found.contains(names.get(i))) {
                System.out.println("dup");
            }
        }

        // RS-P03: autoboxing in loop
        Integer total = 0;
        for (int i = 0; i < 5; i++) {
            total = total + i;

            // RS-Q01: nesting depth 4
            if (i > 2) {
                for (int j = 0; j < 3; j++) {
                    while (j > 0) {
                        if (j == 1) {
                            System.out.println(j);
                        }
                    }
                }
            }
        }

        // RS-Q03: empty catch
        try {
            int x = Integer.parseInt("bad");
        } catch (NumberFormatException e) {
        }

        // RS-Q07: 10 extra branches
        int n = total;
        if (n < 0)      { System.out.println("a"); }
        else if (n < 10) { System.out.println("b"); }
        else if (n < 20) { System.out.println("c"); }
        else if (n < 30) { System.out.println("d"); }
        else if (n < 40) { System.out.println("e"); }
        else if (n < 50) { System.out.println("f"); }
        else if (n < 60) { System.out.println("g"); }
        else if (n < 70) { System.out.println("h"); }
        else if (n < 80) { System.out.println("i"); }
        else if (n < 90) { System.out.println("j"); }
        else             { System.out.println("k"); }

        System.out.println(report + speed + limit);
    }
}
