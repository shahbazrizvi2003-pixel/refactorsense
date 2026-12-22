/**
 * PaymentGateway - BAD Implementation
 * 
 * Missing critical validation:
 * - No payment method check (ECOM-PG-001 violated)
 * - No amount validation (ECOM-PG-002 violated)
 * - No card format validation (ECOM-PG-003 violated)
 * - No expiry check (ECOM-PG-004 violated)
 * - No authorization (ECOM-PG-005 violated)
 */

public class PaymentGateway {

  public PaymentResult processPayment(PaymentInfo payment, double amount) {
    // MISSING: Check if payment method provided
    // MISSING: Validate amount is positive
    // MISSING: Validate card number format
    // MISSING: Check card expiry
    // MISSING: Get authorization
    
    // Just proceeds without validation
    PaymentResult result = new PaymentResult(
      true,  // Always approves
      "FAKE_" + System.currentTimeMillis(),
      amount,
      payment != null ? payment.getMethod() : "UNKNOWN"
    );
    
    return result;
  }

  public static class PaymentInfo {
    private final String method;
    private final String cardNumber;
    private final int expiryMonth;
    private final int expiryYear;

    public PaymentInfo(String method, String cardNumber, int expiryMonth, int expiryYear) {
      this.method = method;
      this.cardNumber = cardNumber;
      this.expiryMonth = expiryMonth;
      this.expiryYear = expiryYear;
    }

    public String getMethod() { return method; }
    public String getCardNumber() { return cardNumber; }
    
    public boolean isExpired() {
      // Not implemented
      return false;
    }
  }

  public static class PaymentResult {
    public final boolean authorized;
    public final String transactionId;
    public final double amount;
    public final String method;

    public PaymentResult(boolean authorized, String transactionId, double amount, String method) {
      this.authorized = authorized;
      this.transactionId = transactionId;
      this.amount = amount;
      this.method = method;
    }
  }
}
