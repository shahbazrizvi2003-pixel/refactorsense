import java.util.List;
import java.util.ArrayList;
import java.io.IOException;     // RS-Q04: unused import

/**
 * java-5-of-10-pass.java
 * 5 of 10 rules pass. 5 rules fail:
 *   FAIL: RS-P01 (string concat in loop)
 *   FAIL: RS-Q03 (empty catch)
 *   FAIL: RS-Q04 (unused import — IOException)
 *   FAIL: RS-Q05 (magic numbers — 100, 50)
 *   FAIL: RS-Q06 (6 parameters)
 *   PASS: RS-P02, RS-P03, RS-Q01, RS-Q02, RS-Q07
 */
public class java_5_of_10_pass {

    // RS-Q06: 6 parameters
    public static String format(String name, int marks, String grade,
                                String subject, String teacher, int year) {
        return name + ": " + marks + " (" + grade + ") " + subject + " " + teacher + " " + year;
    }

    public static String buildReport(List<String> names) {
        String report = "";
        for (String name : names) {
            report = report + "- " + name + "\n";   // RS-P01
        }
        return report;
    }

    public static void main(String[] args) {
        List<String> names = new ArrayList<>();
        names.add("Ali");
        names.add("Sara");

        // RS-Q05: magic numbers
        int passMark = 50;
        int fullMark = 100;

        // RS-Q03: empty catch
        try {
            int x = Integer.parseInt("bad");
        } catch (Exception e) {
        }

        String report = buildReport(names);
        System.out.println(report);
        System.out.println("Pass: " + passMark + " / " + fullMark);
    }
}
