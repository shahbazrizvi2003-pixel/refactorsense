import java.util.List;
import java.util.ArrayList;
import java.io.IOException;       // unused import (RS-Q04)
import java.io.FileNotFoundException; // unused import (RS-Q04)

public class bad {

    // RS-Q06: 6 parameters
    public int calculate(int a, int b, int c, int d, int e, int f) {
        return a + b + c + d + e + f;
    }

    // RS-Q02: method longer than 30 lines
    // RS-Q01: nesting depth > 3
    // RS-Q07: cyclomatic complexity > 10
    // RS-P01: string concat in loop
    // RS-P02: contains() in loop
    // RS-P03: autoboxing in loop
    // RS-Q05: magic numbers
    // RS-Q03: empty catch
    public static void main(String[] args) {
        // RS-Q05: magic numbers
        int speed = 120;
        int limit = 999;
        double rate = 3.14;

        // RS-P01: string concatenation in a loop
        String report = "";
        for (int i = 0; i < 10; i++) {
            report = report + "line" + i;   // RS-P01
        }

        // RS-P02: contains() inside a loop
        List<String> names = new ArrayList<>();
        List<String> found = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            if (found.contains(names.get(i))) {  // RS-P02
                System.out.println("dup");
            }
        }

        // RS-P03: autoboxing in a loop
        Integer total = 0;
        for (int i = 0; i < 5; i++) {
            total = total + i;              // RS-P03

            // RS-Q01: nesting depth 4
            if (i > 2) {                   // depth 1
                for (int j = 0; j < 3; j++) {  // depth 2
                    while (j > 0) {             // depth 3
                        if (j == 1) {           // depth 4 — violation
                            System.out.println(j);
                        }
                    }
                }
            }
        }

        // RS-Q03: empty catch block
        try {
            int x = Integer.parseInt("bad");
        } catch (NumberFormatException e) {
        }

        // RS-Q07: enough branches to exceed complexity 10
        int n = total;
        if (n < 0) { System.out.println("a"); }
        else if (n < 10) { System.out.println("b"); }
        else if (n < 20) { System.out.println("c"); }
        else if (n < 30) { System.out.println("d"); }
        else if (n < 40) { System.out.println("e"); }
        else if (n < 50) { System.out.println("f"); }
        else if (n < 60) { System.out.println("g"); }
        else if (n < 70) { System.out.println("h"); }
        else if (n < 80) { System.out.println("i"); }
        else if (n < 90) { System.out.println("j"); }
        else { System.out.println("k"); }
    }
}
