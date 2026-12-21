
class HospitalBilling:
    """Hospital billing management."""

    def __init__(self):
        self.invoices = {}
        self.payments = {}

    def create_invoice(self, invoice_id: str, patient_id: str, amount: float):
        """Create a billing invoice for a patient."""
        
        # REQ-19: Reject invoice if invoice identifier is missing or blank
        if invoice_id is None or not invoice_id.strip():
            raise ValueError("Invoice identifier cannot be empty")

        # REQ-20: Reject invoice if patient identifier is missing or blank
        if patient_id is None or not patient_id.strip():
            raise ValueError("Patient identifier cannot be empty")

        # REQ-21: Reject invoice if amount is not a positive number
        if type(amount) is not (int or float) or amount <= 0:
            raise ValueError("Amount must be positive")

        # Store the invoice
        self.invoices[invoice_id] = {"patient_id": patient_id, "amount": amount}
        return True

    def process_payment(self, invoice_id: str, payment_amount: float):
        """Process a payment for an invoice."""
        
        # REQ-22: Reject payment if invoice identifier is missing or blank
        if invoice_id is None or not invoice_id.strip():
            raise ValueError("Invoice identifier cannot be empty")

        # REQ-23: Reject payment if payment amount is not a positive number
        if type(payment_amount) is not (int or float) or payment_amount <= 0:
            raise ValueError("Payment amount must be positive")

        # REQ-24: Reject payment if the specified invoice does not exist
        if invoice_id not in self.invoices:
            raise ValueError("Invoice not found")

        # Store the payment
        self.payments[invoice_id] = payment_amount
        return True


if __name__ == "__main__":
    billing = HospitalBilling()
    billing.create_invoice("INV-001", "P001", 1000.0)
    billing.process_payment("INV-001", 1000.0)
    print("Billing processed successfully")
