import java.util.List;
import java.util.ArrayList;

/**
 * medium.java — fails 4 rules, passes 6.
 * Gate allows execution (6 >= minPassCount of 2).
 *
 * FAILS:  RS-P01 (string concat in loop)
 *         RS-Q03 (empty catch)
 *         RS-Q04 (unused import — ArrayList never used by simple name)
 *         RS-Q05 (magic numbers 30, 5)
 * PASSES: RS-P02, RS-P03, RS-Q01, RS-Q02, RS-Q06, RS-Q07
 */
public class medium {

    public static void main(String[] args) {

        // RS-Q05: magic numbers
        int timeout   = 30;
        int maxRetries = 5;

        // RS-P01: string concatenation in a loop
        String log = "";
        for (int i = 0; i < 10; i++) {
            log = log + "entry " + i + "\n";
        }

        // RS-Q03: empty catch block
        try {
            int x = Integer.parseInt("bad");
        } catch (Exception e) {
        }

        System.out.println("Log length: " + log.length());
        System.out.println("Timeout: "    + timeout);
        System.out.println("Retries: "    + maxRetries);
    }
}
