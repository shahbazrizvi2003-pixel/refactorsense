public class StockManagement {
    public int issueStock(String productIdentifier, int transactionQuantity, int currentStock) {
        if (transactionQuantity <= 0) {
            throw new IllegalArgumentException("Transaction quantity must be positive");
        }
        if (currentStock < transactionQuantity) {
            throw new IllegalArgumentException("Insufficient stock");
        }
        return currentStock - transactionQuantity;
    }
}
