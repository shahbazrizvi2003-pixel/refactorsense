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
 *   switch case literals               — RS-Q05 must NOT flag
 */
public class TrapFalseAlarms {

    // Allowed: constants with any value
    private static final int    MAX_SIZE   = 100;
    private static final int    MIN_SCORE  = 50;
    private static final double HALF       = 0.5;
    private static final int    DAYS       = 365;

    // Allowed: Integer declared outside loop, never updated inside loop
    private static Integer cachedResult = 0;

    public static void main(String[] args) {

        // Trap 1: += on a number — RS-P01 must NOT flag this
        int sum = 0;
        for (int i = 0; i < MAX_SIZE; i++) {
            sum += i;              // numeric += — NOT a string concat violation
        }

        // Trap 2: .contains() on a Set — RS-P02 must NOT flag this
        Set<String> lookup = new HashSet<>();
        lookup.add("ali");
        lookup.add("sara");
        List<String> names = new ArrayList<>();
        names.add("ali");
        for (String name : names) {
            if (lookup.contains(name)) {   // Set.contains() — O(1), not a violation
                System.out.println("Found: " + name);
            }
        }

        // Trap 3: String.contains() — RS-P02 must NOT flag this
        String sentence = "hello world";
        List<String> words = new ArrayList<>();
        words.add("hello");
        for (String word : words) {
            if (sentence.contains(word)) {  // String.contains() — not a list
                System.out.println("Word found");
            }
        }

        // Trap 4: array index literals — RS-Q05 must NOT flag
        int[] scores = new int[MAX_SIZE];
        scores[0] = 1;
        scores[1] = MIN_SCORE;

        // Trap 5: switch case literals — RS-Q05 must NOT flag
        int day = 3;
        switch (day) {
            case 1: System.out.println("Mon"); break;
            case 2: System.out.println("Tue"); break;
            case 3: System.out.println("Wed"); break;
            default: System.out.println("Other");
        }

        // Trap 6: 0.5 as named constant — RS-Q05 must NOT flag
        double half = HALF * sum;

        // Trap 7: Integer outside loop — RS-P03 must NOT flag
        cachedResult = sum;   // assigned once, not inside a loop

        System.out.println("sum=" + sum + " half=" + half
                         + " days=" + DAYS + " cached=" + cachedResult);
    }
}
