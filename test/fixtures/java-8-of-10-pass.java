import java.util.List;
import java.util.ArrayList;

/**
 * java-8-of-10-pass.java
 * 8 of 10 rules pass. 2 rules fail:
 *   FAIL: RS-P01 (string concat in loop)
 *   FAIL: RS-Q03 (empty catch)
 *   PASS: RS-P02, RS-P03, RS-Q01, RS-Q02, RS-Q04, RS-Q05, RS-Q06, RS-Q07
 */
public class java_8_of_10_pass {

    public static String buildReport(List<String> names) {
        String report = "";
        for (String name : names) {
            report = report + name + "\n";  // RS-P01: string concat in loop
        }
        return report;
    }

    public static int parseNumber(String text) {
        try {
            return Integer.parseInt(text);
        } catch (NumberFormatException e) {
            // RS-Q03: empty catch — should log the error
        }
        return 0;
    }

    public static void main(String[] args) {
        List<String> names = new ArrayList<>();
        names.add("Ali");
        names.add("Sara");
        names.add("Ahmed");

        String report = buildReport(names);
        System.out.println(report);

        int value = parseNumber("42");
        System.out.println("Value: " + value);
    }
}
