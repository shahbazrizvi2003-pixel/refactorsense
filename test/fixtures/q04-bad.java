import java.util.List;       // used as type
import java.util.ArrayList;  // unused - never referenced by simple name
import java.io.IOException;  // unused

public class Q04Bad {
    public static void main(String[] args) {
        List<String> items = new java.util.LinkedList<>();
        items.add("hello");
    }
}
