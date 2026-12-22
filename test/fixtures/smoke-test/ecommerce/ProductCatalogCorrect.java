public class ProductCatalog {
    public void addProduct(String productId, String name, double price, int stock, String category) {
        if (price < 0) {
            throw new IllegalArgumentException("Price cannot be negative");
        }
        if (stock < 0) {
            throw new IllegalArgumentException("Stock quantity cannot be negative");
        }
    }
}
