class ProductRegistration:
    def __init__(self):
        self.catalogue = {}

    def register_product(
        self,
        product_id: str,
        product_name: str,
        unit_price: float,
        opening_quantity: int
    ):
        # REQ-01: A product identifier is required.
        if product_id is None or not product_id.strip():
            raise ValueError("Product identifier is required")

        # REQ-02: A product name is required.
        if product_name is None or not product_name.strip():
            raise ValueError("Product name is required")

        # REQ-03: Reject duplicate identifiers.
        if product_id in self.catalogue:
            raise ValueError("Product already exists")

        # REQ-04: A zero price is valid; negative prices are not.
        if unit_price < 0:
            raise ValueError("Unit price cannot be negative")

        # REQ-05: Opening quantity is an integer from 0 to 1000.
        if type(opening_quantity) is not int or opening_quantity < 0 or opening_quantity > 1000:
            raise ValueError("Invalid opening quantity")

        # REQ-06: Store the supplied product fields and initial stock.
        self.catalogue[product_id] = {
            "product_id": product_id,
            "product_name": product_name,
            "unit_price": unit_price,
            "opening_quantity": opening_quantity,
            "stock": opening_quantity
        }
        return self.catalogue[product_id]


if __name__ == "__main__":
    registration = ProductRegistration()
    print(registration.register_product("PR001", "Keyboard", 1500, 25))
