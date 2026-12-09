/**
 * CommentsOnly.java — edge case: a class with only comments and a main method.
 * Expected failures: NONE
 * Tests that rules do not flag comments as magic numbers, unused imports, etc.
 */
// This file has no imports, no magic numbers, no loops and no catch blocks.
// Every rule should pass cleanly.
public class CommentsOnly {
    public static void main(String[] args) {
        // Nothing to do here
        System.out.println("Hello from CommentsOnly");
    }
}
