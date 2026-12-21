class StockManagement:
    def __init__(self, catalogue):
        self.catalogue = catalogue

    def transact(
        self,
        product_id: str,
        transaction_type: str,
        transaction_quantity: int
    ):
        # REQ-07: The product must exist in the catalogue.
        if product_id not in self.catalogue:
            raise ValueError("Unknown product")

        # REQ-08: A transaction quantity must be a positive integer.
        if type(transaction_quantity) is not int or transaction_quantity <= 0:
            raise ValueError("Transaction quantity must be a positive integer")

        if transaction_type not in ("RECEIPT", "ISSUE"):
            raise ValueError("Invalid transaction type")

        current_stock = self.catalogue[product_id]["stock"]

        if transaction_type == "RECEIPT":
            # REQ-10: A receipt cannot take stock above 10000.
            if current_stock + transaction_quantity > 10000:
                raise ValueError("Maximum stock exceeded")

            # REQ-11: Receipt increases stock.
            self.catalogue[product_id]["stock"] = current_stock + transaction_quantity
        else:
            # REQ-09: An issue must not exceed available stock.
            if transaction_quantity > current_stock:
                raise ValueError("Insufficient stock")

            # REQ-12: Issue decreases stock.
            self.catalogue[product_id]["stock"] = current_stock - transaction_quantity

        return self.catalogue[product_id]["stock"]


if __name__ == "__main__":
    catalogue = {"PR001": {"stock": 25}}
    inventory = StockManagement(catalogue)
    print("After receipt:", inventory.transact("PR001", "RECEIPT", 10))
    print("After issue:", inventory.transact("PR001", "ISSUE", 5))
