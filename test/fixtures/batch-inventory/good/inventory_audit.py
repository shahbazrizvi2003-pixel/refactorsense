class InventoryAudit:
    def __init__(self):
        self.audit_history = []
        self.transaction_ids = set()

    def record_transaction(
        self,
        transaction_id: str,
        product_id: str,
        transaction_type: str,
        transaction_quantity: int
    ):
        # REQ-19: A transaction identifier is required.
        if transaction_id is None or not transaction_id.strip():
            raise ValueError("Transaction identifier is required")

        # REQ-20: A product identifier is required.
        if product_id is None or not product_id.strip():
            raise ValueError("Product identifier is required")

        # REQ-21: Only receipt and issue transactions are valid.
        if transaction_type not in ("RECEIPT", "ISSUE"):
            raise ValueError("Invalid transaction type")

        # REQ-22: The recorded quantity is a positive integer.
        if type(transaction_quantity) is not int or transaction_quantity <= 0:
            raise ValueError("Invalid transaction quantity")

        # REQ-23: The index represents identifiers already in audit history.
        if transaction_id in self.transaction_ids:
            raise ValueError("Duplicate transaction")

        # REQ-24: Append one record with all supplied fields.
        self.audit_history.append({
            "transaction_id": transaction_id,
            "product_id": product_id,
            "transaction_type": transaction_type,
            "transaction_quantity": transaction_quantity
        })
        self.transaction_ids.add(transaction_id)
        return self.audit_history[-1]


if __name__ == "__main__":
    audit = InventoryAudit()
    print(audit.record_transaction("TX001", "PR001", "RECEIPT", 10))
    print("Records:", len(audit.audit_history))
