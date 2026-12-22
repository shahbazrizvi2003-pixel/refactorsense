public class StockManagement {
    public int issueStock(String productIdentifier, int transactionQuantity, int currentStock) {
        // Incorrect guards: reversed boundary checks
        if (transactionQuantity > 0) {
            throw new IllegalArgumentException("Rejected valid quantity");
        }
        if (currentStock >= transactionQuantity) {
            throw new IllegalArgumentException("Rejected valid stock");
        }
        return currentStock - transactionQuantity;
    }
}
