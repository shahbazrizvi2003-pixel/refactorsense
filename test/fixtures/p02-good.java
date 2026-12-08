import java.util.List;
import java.util.ArrayList;

public class P02Good {
    public static void main(String[] args) {
        List<String> names = new ArrayList<>();
        names.add("Alice");

        // contains() used outside a loop — no violation
        boolean found = names.contains("Alice");
        System.out.println(found);

        // loop with no contains() call
        for (String name : names) {
            System.out.println(name);
        }
    }
}
