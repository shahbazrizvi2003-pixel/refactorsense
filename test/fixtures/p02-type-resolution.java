import java.util.List;
import java.util.ArrayList;
import java.util.LinkedList;
import java.util.Vector;
import java.util.HashSet;
import java.util.Set;
import java.util.TreeSet;
import java.util.Map;
import java.util.HashMap;
import java.util.Collection;

/**
 * p02-type-resolution.java
 * Tests for RS-P02 type-aware contains() detection.
 *
 * MUST FLAG: List, ArrayList, LinkedList, Vector (locals, params, fields)
 * MUST NOT FLAG: Set, HashSet, TreeSet, Map, String, Collection, var,
 *                unknown receivers, method-call results, this.field
 */
class P02TypeResolution {

    // fields
    List<String>     fieldList    = new ArrayList<>();
    Set<String>      fieldSet     = new HashSet<>();
    ArrayList<String> fieldArrayList = new ArrayList<>();

    // ── must flag ──────────────────────────────────────────────────
    void flagList() {
        List<String> names = new ArrayList<>();
        List<String> found = new ArrayList<>();
        for (int i = 0; i < names.size(); i++) {
            if (found.contains(names.get(i))) {} // RS-P02: List local
        }
    }

    void flagArrayList() {
        ArrayList<String> items = new ArrayList<>();
        ArrayList<String> search = new ArrayList<>();
        for (String s : items) {
            if (search.contains(s)) {} // RS-P02: ArrayList local, enhanced-for
        }
    }

    void flagLinkedList() {
        LinkedList<String> q = new LinkedList<>();
        LinkedList<String> seen = new LinkedList<>();
        while (!q.isEmpty()) {
            if (seen.contains(q.peek())) {} // RS-P02: LinkedList, while
        }
    }

    void flagVector() {
        Vector<String> v = new Vector<>();
        Vector<String> done = new Vector<>();
        int i = 0;
        do {
            if (done.contains(v.get(i))) {} // RS-P02: Vector, do-while
            i++;
        } while (i < v.size());
    }

    void flagListParam(List<String> names, List<String> found) {
        for (String n : names) {
            if (found.contains(n)) {} // RS-P02: List parameter
        }
    }

    void flagListField() {
        ArrayList<String> other = new ArrayList<>();
        for (String s : other) {
            if (fieldList.contains(s)) {} // RS-P02: List field
        }
    }

    // ── must NOT flag ──────────────────────────────────────────────
    void noFlagSet() {
        Set<String> lookup = new HashSet<>();
        List<String> names = new ArrayList<>();
        for (String s : names) {
            if (lookup.contains(s)) {} // Set — O(1), not a violation
        }
    }

    void noFlagHashSet() {
        HashSet<String> hs = new HashSet<>();
        List<String> names = new ArrayList<>();
        for (String s : names) {
            if (hs.contains(s)) {} // HashSet — not flagged
        }
    }

    void noFlagTreeSet() {
        TreeSet<String> ts = new TreeSet<>();
        List<String> names = new ArrayList<>();
        for (String s : names) {
            if (ts.contains(s)) {} // TreeSet — not flagged
        }
    }

    void noFlagMap() {
        Map<String, Integer> map = new HashMap<>();
        List<String> keys = new ArrayList<>();
        for (String k : keys) {
            if (map.containsKey(k)) {} // containsKey — different method
        }
    }

    void noFlagString() {
        String sentence = "hello world";
        List<String> words = new ArrayList<>();
        for (String w : words) {
            if (sentence.contains(w)) {} // String — not flagged
        }
    }

    void noFlagCollection() {
        Collection<String> col = new ArrayList<>();
        List<String> names = new ArrayList<>();
        for (String s : names) {
            if (col.contains(s)) {} // Collection — not flagged (D2)
        }
    }

    void noFlagMethodResult() {
        List<String> names = new ArrayList<>();
        for (String s : names) {
            if (getItems().contains(s)) {} // method-call result — not flagged (D3)
        }
    }

    void noFlagThisField() {
        List<String> names = new ArrayList<>();
        for (String s : names) {
            if (fieldSet.contains(s)) {} // Set field — not flagged
        }
    }

    void noFlagOutsideLoop() {
        List<String> names = new ArrayList<>();
        List<String> found = new ArrayList<>();
        boolean b = found.contains("x"); // outside loop — not flagged
        System.out.println(b);
    }

    private List<String> getItems() { return new ArrayList<>(); }
}
