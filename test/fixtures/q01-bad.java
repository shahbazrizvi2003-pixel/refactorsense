public class Q01Bad {
    public void deepMethod() {
        if (true) {           // depth 1
            for (int i = 0; i < 10; i++) {  // depth 2
                while (true) {              // depth 3
                    if (i > 5) {            // depth 4 — violation
                        System.out.println(i);
                    }
                }
            }
        }
    }
}
