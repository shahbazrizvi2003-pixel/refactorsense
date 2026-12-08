public class P03Bad {
    public static void main(String[] args) {
        Integer sum = 0;                      // wrapper type
        for (int i = 0; i < 10; i++) {
            sum = sum + i;                    // RS-P03: autoboxing — Integer updated in loop
        }

        Long total = 0L;
        for (int j = 0; j < 5; j++) {
            total += j;                       // RS-P03: autoboxing — Long updated in loop
        }
    }
}
