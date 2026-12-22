/**
 * ShoppingCart - BAD Implementation
 * 
 * Missing critical validation:
 * - No catalog lookup (ECOM-SC-001 violated)
 * - No quantity validation (ECOM-SC-002 violated)
 * - No stock check (ECOM-SC-003 violated)
 * - Allows empty checkout (ECOM-SC-005 violated)
 */

public class ShoppingCart {
  private final String cartId;
  private final Map<String, CartItem> items = new HashMap<>();

  public ShoppingCart(String cartId, ProductCatalog catalog) {
    this.cartId = cartId;
  }

  public void addItem(String productId, int quantity) {
    // MISSING: Catalog lookup to verify product exists
    // MISSING: Quantity validation
    // MISSING: Stock availability check
    
    CartItem item = new CartItem(productId, 0, quantity);
    items.put(productId, item);
  }

  public void removeItem(String productId) {
    items.remove(productId);
  }

  public void checkout() {
    // MISSING: Check if cart has items
    // Just proceeds even if empty
    
    double total = calculateTotal();
    // ... proceed with payment
  }

  public double calculateTotal() {
    return items.values().stream()
      .mapToDouble(item -> item.price * item.quantity)
      .sum();
  }

  public int getItemCount() {
    return items.size();
  }

  private static class CartItem {
    String productId;
    double price;
    int quantity;

    CartItem(String productId, double price, int quantity) {
      this.productId = productId;
      this.price = price;
      this.quantity = quantity;
    }
  }
}
