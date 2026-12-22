public class ProductCatalog {
    public void addProduct(String productId, String name, double price, int stock, String category) {
        // Incorrect guards: reversed boundary checks for price and stock
        if (price >= 0) {
            throw new IllegalArgumentException("Rejected valid price");
        }
        if (stock >= 0) {
            throw new IllegalArgumentException("Rejected valid stock");
        }
    }
}
