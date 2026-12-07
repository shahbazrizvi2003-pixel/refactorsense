ASpublic class P01Bad {
    public static void main(String[] args) {
        String result = "";
        for (int i = 0; i < 10; i++) {
            result = result + "x";   // RS-P01: + on a String inside a loop
        }

        String other = "";
        while (other.length() < 5) {
            other += "y";            // RS-P01: += on a String inside a loop
        }
    }
}
