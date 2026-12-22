/**
 * PaymentGateway - GOOD Implementation
 * 
 * Correctly validates all payment requirements:
 * - Payment method provided
 * - Amount is positive
 * - Card format valid
 * - Card not expired
 * - Authorization obtained
 */

public class PaymentGateway {
  private static final long CARD_LENGTH = 16;

  public PaymentResult processPayment(PaymentInfo payment, double amount) {
    // ECOM-PG-001: Payment method must be provided
    if (payment == null || payment.getMethod() == null) {
      throw new IllegalArgumentException("Payment method required");
    }

    // ECOM-PG-002: Payment amount must be positive
    if (amount <= 0) {
      throw new IllegalArgumentException("Payment amount must be positive");
    }

    // ECOM-PG-003: Card number must be valid format
    String cardNumber = payment.getCardNumber();
    if (cardNumber == null || cardNumber.length() != CARD_LENGTH) {
      throw new IllegalArgumentException("Invalid card number");
    }

    // Validate card is numeric
    if (!cardNumber.matches("\\d{16}")) {
      throw new IllegalArgumentException("Card number must be 16 digits");
    }

    // ECOM-PG-004: Card must not be expired
    if (payment.isExpired()) {
      throw new IllegalArgumentException("Card is expired");
    }

    // ECOM-PG-005: Payment authorization must be obtained
    PaymentResult result = authorizePayment(payment, amount);
    if (!result.authorized) {
      throw new PaymentAuthorizationException("Payment authorization failed");
    }

    return result;
  }

  private PaymentResult authorizePayment(PaymentInfo payment, double amount) {
    // Simulate authorization (in reality, would call payment processor)
    boolean authorized = !payment.isExpired() && amount > 0;
    
    return new PaymentResult(
      authorized,
      authorized ? "AUTH_" + System.currentTimeMillis() : null,
      amount,
      payment.getMethod()
    );
  }

  public static class PaymentInfo {
    private final String method;  // "CREDIT_CARD", "PAYPAL", etc.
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
      int currentYear = java.time.Year.now().getValue();
      int currentMonth = java.time.MonthDay.now().getMonthValue();
      
      if (expiryYear < currentYear) return true;
      if (expiryYear == currentYear && expiryMonth < currentMonth) return true;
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

  public static class PaymentAuthorizationException extends RuntimeException {
    public PaymentAuthorizationException(String message) {
      super(message);
    }
  }
}
