public class Q07Good {
    // Complexity = 1 + 3 = 4, well within limit
    public String classify(int n) {
        if (n < 0) {        // +1
            return "negative";
        } else if (n == 0) { // +1
            return "zero";
        } else if (n < 10) { // +1
            return "small";
        } else {
            return "large";
            

        }
    }
}
