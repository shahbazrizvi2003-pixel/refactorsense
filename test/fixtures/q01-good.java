public class Q01Good {
    public void shallowMethod() {
        if (true) {              // depth 1
            for (int i = 0; i < 10; i++) {  // depth 2
                System.out.println(i);       // depth 2, no deeper
            }
        }
    }
}
