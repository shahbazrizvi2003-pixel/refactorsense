import java.util.List;
import java.util.ArrayList;

public class P02Bad {
    public static void main(String[] args) {
        List<String> names = new ArrayList<>();
        names.add("Alice");
        names.add("Bob");

        List<String> search = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            if (search.contains(names.get(i))) {  // RS-P02: contains() inside loop
                System.out.println("found");
            }
        }
    }
}
