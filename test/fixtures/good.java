import java.util.List;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;

/**
 * good.java — passes all 10 RefactorSense rules.
 *
 * RS-P01 PASS: no string + in loops (uses StringBuilder)
 * RS-P02 PASS: no contains() in loops
 * RS-P03 PASS: no wrapper types updated in loops
 * RS-Q01 PASS: nesting depth never exceeds 2
 * RS-Q02 PASS: every method is short
 * RS-Q03 PASS: catch blocks have statements
 * RS-Q04 PASS: all imports are used
 * RS-Q05 PASS: no magic numbers (constants used)
 * RS-Q06 PASS: no method has more than 4 params
 * RS-Q07 PASS: complexity is low
 */
public class good {

    private static final int MAX_ITEMS = 10;
    private static final String PREFIX = "item-";

    public static List<String> buildList(int count) {
        List<String> result = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            StringBuilder sb = new StringBuilder();
            sb.append(PREFIX);
            sb.append(i);
            result.add(sb.toString());
        }
        return result;
    }

    public static boolean containsItem(Set<String> lookup, String target) {
        return lookup.contains(target);
    }

    public static void main(String[] args) {
        List<String> items = buildList(MAX_ITEMS);

        Set<String> lookup = new HashSet<>(items);
        boolean found = containsItem(lookup, PREFIX + 1);

        try {
            int value = Integer.parseInt("42");
            System.out.println("Parsed: " + value);
        } catch (NumberFormatException e) {
            System.err.println("Parse error: " + e.getMessage());
        }

        if (found) {
            System.out.println("Found item");
        }
    }
}
