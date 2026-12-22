class ProductCatalog:
    def __init__(self):
        self.products = {}

    def add_product(self, product_id: str, name: str, price: float, stock: int, category: str):
        # Incorrect guards: reversed boundary checks
        if price >= 0:
            raise ValueError("Rejected valid price")
        if stock >= 0:
            raise ValueError("Rejected valid stock")
        self.products[product_id] = {"name": name, "price": price, "stock": stock, "category": category}
