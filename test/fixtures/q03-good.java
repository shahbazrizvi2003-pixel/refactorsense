public class Q03Good {
    public static void main(String[] args) {
        try {
            int x = Integer.parseInt("abc");
        } catch (NumberFormatException e) {
            System.err.println("Bad input: " + e.getMessage());
        }

        try {
            String s = null;
            s.length();
        } catch (NullPointerException e) {
            throw new RuntimeException("unexpected null", e);
        }
    }
}
