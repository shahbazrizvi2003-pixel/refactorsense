public class ProductCatalog {
    public void addProduct(String productId, String name, double price, int stock, String category) {
        // Partial implementation: only validates stock
        if (stock < 0) {
            throw new IllegalArgumentException("Stock quantity cannot be negative");
        }
    }
}
