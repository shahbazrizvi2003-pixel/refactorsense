import java.util.List;
import java.util.ArrayList;

public class medium {

    // RS-Q06: PASS (3 params, under limit)
    public int add(int a, int b, int c) {
        return a + b + c;
    }

    public static void main(String[] args) {

        // RS-Q05: FAIL — magic numbers used directly
        int timeout = 30;
        int maxRetries = 5;

        // RS-P01: FAIL — string concat in loop
        String log = "";
        for (int i = 0; i < 10; i++) {
            log = log + "entry" + i;
        }

        // RS-P02: PASS — no contains() in loop
        List<String> items = new ArrayList<>();
        for (String item : items) {
            System.out.println(item);
        }

        // RS-Q03: FAIL — empty catch
        try {
            int x = Integer.parseInt("oops");
        } catch (Exception e) {
        }

        // RS-Q01: PASS — max depth is 2
        for (int i = 0; i < 3; i++) {       // depth 1
            if (i > 0) {                     // depth 2
                System.out.println(i);
            }
        }

        // RS-Q02: PASS — this method is under 30 lines from here
        System.out.println("done " + timeout + " " + maxRetries);
    }
}
