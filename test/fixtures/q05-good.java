public class Q05Good {
    // constants are allowed
    private static final int MAX_SPEED = 100;
    private static final double TAX_RATE = 0.15;
    private static final int ZERO = 0;

    public static void main(String[] args) {
        int x = 0;    // 0 allowed
        int y = 1;    // 1 allowed
        int z = -1;   // -1 allowed
        if (x > MAX_SPEED) {
            x = ZERO;
        }
    }
}
