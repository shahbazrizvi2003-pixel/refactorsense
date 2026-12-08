public class Q07Bad {
    // Complexity = 1 + 11 decision points = 12, exceeds 10
    public String classify(int n) {
        if (n < 0) {                    // +1
            return "negative";
        } else if (n == 0) {            // +1
            return "zero";
        } else if (n < 10) {            // +1
            return "small";
        } else if (n < 100) {           // +1
            return "medium";
        } else if (n < 1000) {          // +1
            return "large";
        } else if (n < 10000) {         // +1
            return "huge";
        } else if (n < 100000) {        // +1
            return "enormous";
        } else if (n < 1000000) {       // +1
            return "gigantic";
        } else if (n < 10000000) {      // +1
            return "astronomical";
        } else if (n < 100000000) {     // +1
            return "cosmic";
        } else {
            return "infinite";          // +1
        }
    }
}
