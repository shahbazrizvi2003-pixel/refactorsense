public class Q05Bad {
    public static void main(String[] args) {
        int speed = 42;           // magic number
        double tax = 0.15;        // magic number
        int retries = 3;          // magic number
        if (speed > 100) {        // magic number
            speed = 0;            // 0 is allowed
        }
    }
}
