class StockManagement:
    def __init__(self, catalogue):
        self.catalogue = catalogue

    def transact(self, product_id: str, transaction_type: str, transaction_quantity: int):
        # Partial implementation: only validates positive transaction quantity
        if type(transaction_quantity) is not int or transaction_quantity <= 0:
            raise ValueError("Transaction quantity must be a positive integer")

        return self.catalogue[product_id]["stock"]
