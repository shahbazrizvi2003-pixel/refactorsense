public class P01Good {
    public static void main(String[] args) {
        // StringBuilder: no violation
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < 10; i++) {
            sb.append("x");
        }
        String result = sb.toString();

        // concat outside a loop: no violation
        String greeting = "Hello" + " " + "World";
    }
}
