import java.util.List;
import java.util.ArrayList;

public class Check {
    public static void main(String[] args) {
        String s = "";
        for (int i = 0; i < 100; i++) {
            s += i;
        }
        try {
            int x = 42 / 0;
        } catch (Exception e) {
        }
    }
}
