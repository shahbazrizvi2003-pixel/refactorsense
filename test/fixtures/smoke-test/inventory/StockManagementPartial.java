public class StockManagement {
    public int issueStock(String productIdentifier, int transactionQuantity, int currentStock) {
        // Partial implementation: only validates transaction quantity
        if (transactionQuantity <= 0) {
            throw new IllegalArgumentException("Transaction quantity must be positive");
        }
        return currentStock - transactionQuantity;
    }
}
