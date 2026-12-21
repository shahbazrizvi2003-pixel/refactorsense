class StockAlerts:
    def classify_stock(
        self,
        current_stock: int,
        reorder_threshold: int,
        maximum_stock_threshold: int
    ):
        # REQ-13: Current stock must be a non-negative integer.
        if type(current_stock) is not int or current_stock < 0:
            raise ValueError("Invalid current stock")

        # REQ-14: The reorder threshold is an integer from 1 to 1000.
        if type(reorder_threshold) is not int or reorder_threshold < 1 or reorder_threshold > 1000:
            raise ValueError("Invalid reorder threshold")

        # REQ-15: The maximum is strictly above reorder and at most 10000.
        if type(maximum_stock_threshold) is not int or maximum_stock_threshold <= reorder_threshold or maximum_stock_threshold > 10000:
            raise ValueError("Invalid maximum stock threshold")

        # REQ-16: Zero stock is out of stock.
        if current_stock == 0:
            return "OUT_OF_STOCK"

        # REQ-17: Positive stock at or below reorder is low stock.
        if current_stock > 0 and current_stock <= reorder_threshold:
            return "LOW_STOCK"

        # REQ-18: Stock above the maximum is overstock.
        if current_stock > maximum_stock_threshold:
            return "OVERSTOCK"

        return "NORMAL"


if __name__ == "__main__":
    alerts = StockAlerts()
    print(alerts.classify_stock(0, 10, 100))
    print(alerts.classify_stock(5, 10, 100))
    print(alerts.classify_stock(101, 10, 100))
