import java.util.HashSet;
import java.util.Set;
import java.util.List;
import java.util.ArrayList;

/**
 * TrapFalseAlarms.java — tests for false alarms.
 * Expected failures: NONE — every rule must pass on this file.
 *
 * If any rule flags this file, that is a real bug in the rule.
 *
 * Traps:
 *   += on a number inside a loop       — RS-P01 must NOT flag (only strings)
 *   .contains() on a Set inside a loop — RS-P02 must NOT flag (only lists)
 *   .contains() on a String            — RS-P02 must NOT flag
 *   Integer declared but not in loop   — RS-P03 must NOT flag
 *   Numbers in static final constants  — RS-Q05 must NOT flag
 *   Array index literals               — RS-Q05 must NOT flag
 *   0.5 as a constant                  — RS-Q05 must NOT flag
 *   switch case literals               — RS-Q05 must NOT flag (D5)
 */
public class TrapFalseAlarms {

    // All magic numbers extracted to named constants (D6)
    private static final int    MAX_SIZE   = 100;
    private static final int    MIN_SCORE  = 50;
    private static final double HALF       = 0.5;
    private static final int    DAYS       = 365;
    private static final int    DAY_WED    = 3;   // used in switch trap

    // Integer declared outside loop, never updated inside loop — RS-P03 must NOT flag
    private static Integer cachedResult = 0;

    /** Trap 1: numeric += in loop — RS-P01 must NOT flag */
    private static int trapNumericPlusEquals() {
        int sum = 0;
        for (int i = 0; i < MAX_SIZE; i++) {
            sum += i;    // numeric += — not a string concat violation
        }
        return sum;
    }

    /** Trap 2+3: Set.contains() and String.contains() in loop — RS-P02 must NOT flag */
    private static void trapContainsNotList() {
        Set<String> lookup = new HashSet<>();
        lookup.add("ali");
        List<String> names = new ArrayList<>();
        names.add("ali");
        for (String name : names) {
            if (lookup.contains(name)) {   // Set — not a List violation
                System.out.println("Found: " + name);
            }
        }

        String sentence = "hello world";
        List<String> words = new ArrayList<>();
        words.add("hello");
        for (String word : words) {
            if (sentence.contains(word)) { // String — not a List violation
                System.out.println("Word found");
            }
        }
    }

    /** Trap 4+5: array indexes and switch case literals — RS-Q05 must NOT flag */
    private static void trapIndexesAndCases() {
        int[] scores = new int[MAX_SIZE];
        scores[0] = 1;
        scores[1] = MIN_SCORE;

        // switch case literals must not be flagged (D5)
        switch (DAY_WED) {
            case 1: System.out.println("Mon"); break;
            case 2: System.out.println("Tue"); break;
            case 3: System.out.println("Wed"); break;
            default: System.out.println("Other");
        }
    }

    public static void main(String[] args) {
        int sum = trapNumericPlusEquals();
        trapContainsNotList();
        trapIndexesAndCases();

        // Trap 6: 0.5 as named constant — RS-Q05 must NOT flag
        double half = HALF * sum;

        // Trap 7: Integer outside loop — RS-P03 must NOT flag
        cachedResult = sum;

        System.out.println("sum=" + sum + " half=" + half
                         + " days=" + DAYS + " cached=" + cachedResult);
    }
}
