/**
 * ProductCatalog - GOOD Implementation
 * 
 * Correctly validates all product requirements:
 * - Null/empty checks for ID and name
 * - Boundary checks for price and stock
 * - Category validation
 */

public class ProductCatalog {
  private final Map<String, Product> products = new HashMap<>();
  private static final Set<String> VALID_CATEGORIES = Set.of(
    "Electronics", "Clothing", "Food", "Books", "Toys", "Home"
  );

  public void addProduct(String productId, String name, double price, int stock, String category) {
    // ECOM-PC-001: Product ID must not be null or empty
    if (productId == null || productId.isEmpty()) {
      throw new IllegalArgumentException("Product ID required");
    }

    // ECOM-PC-002: Product name must not be blank
    if (name == null || name.trim().isEmpty()) {
      throw new IllegalArgumentException("Product name required");
    }

    // ECOM-PC-003: Price must be non-negative
    if (price < 0) {
      throw new IllegalArgumentException("Price cannot be negative");
    }

    // ECOM-PC-004: Stock quantity must be non-negative
    if (stock < 0) {
      throw new IllegalArgumentException("Stock quantity cannot be negative");
    }

    // ECOM-PC-005: Category must be valid
    if (category == null || !VALID_CATEGORIES.contains(category)) {
      throw new IllegalArgumentException("Invalid product category");
    }

    Product product = new Product(productId, name, price, stock, category);
    products.put(productId, product);
  }

  public Product getProduct(String productId) {
    if (productId == null || productId.isEmpty()) {
      throw new IllegalArgumentException("Product ID required");
    }
    
    Product product = products.get(productId);
    if (product == null) {
      throw new ProductNotFoundException("Product not found: " + productId);
    }
    return product;
  }

  public void updateStock(String productId, int newStock) {
    if (newStock < 0) {
      throw new IllegalArgumentException("Stock cannot be negative");
    }
    
    Product product = getProduct(productId);
    product.setStock(newStock);
  }

  public static class Product {
    private final String id;
    private final String name;
    private double price;
    private int stock;
    private final String category;

    public Product(String id, String name, double price, int stock, String category) {
      this.id = id;
      this.name = name;
      this.price = price;
      this.stock = stock;
      this.category = category;
    }

    public String getId() { return id; }
    public String getName() { return name; }
    public double getPrice() { return price; }
    public int getStock() { return stock; }
    public String getCategory() { return category; }
    public void setStock(int stock) { this.stock = stock; }
  }
}
