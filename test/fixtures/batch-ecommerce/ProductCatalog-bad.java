/**
 * ProductCatalog - BAD Implementation
 * 
 * Missing critical validation checks:
 * - No null/empty check for productId (ECOM-PC-001 violated)
 * - No name validation (ECOM-PC-002 violated)
 * - No price boundary check (ECOM-PC-003 violated)
 * - Minimal stock validation
 */

public class ProductCatalog {
  private final Map<String, Product> products = new HashMap<>();

  public void addProduct(String productId, String name, double price, int stock, String category) {
    // MISSING: Null/empty check for productId
    // MISSING: Name validation
    // MISSING: Price boundary check
    
    // Only partial validation
    if (stock < 0) {
      throw new IllegalArgumentException("Stock cannot be negative");
    }

    // No category validation
    
    Product product = new Product(productId, name, price, stock, category);
    products.put(productId, product);
  }

  public Product getProduct(String productId) {
    // No validation here either
    return products.get(productId);
  }

  public void updateStock(String productId, int newStock) {
    // Minimal validation
    Product product = products.get(productId);
    if (product != null) {
      product.setStock(newStock);
    }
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
