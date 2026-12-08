public class P03Good {
    public static void main(String[] args) {
        int sum = 0;             // primitive — no autoboxing
        for (int i = 0; i < 10; i++) {
            sum += i;
        }

        long total = 0L;         // primitive long — no autoboxing
        for (int j = 0; j < 5; j++) {
            total += j;
        }
    }
}
