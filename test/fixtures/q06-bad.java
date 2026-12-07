public class Q06Bad {
    // 5 parameters — exceeds default max of 4
    public int add(int a, int b, int c, int d, int e) {
        return a + b + c + d + e;
    }

    // 6 parameters
    public void configure(String host, int port, String user,
                          String pass, int timeout, boolean ssl) {
    }
}
