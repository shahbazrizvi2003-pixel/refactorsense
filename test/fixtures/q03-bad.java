public class Q03Bad {
    public static void main(String[] args) {
        try {
            int x = Integer.parseInt("abc");
        } catch (NumberFormatException e) {
            // empty — RS-Q03 violation
        }

        try {
            String s = null;
            s.length();
        } catch (NullPointerException e) {
        }
    }
}
