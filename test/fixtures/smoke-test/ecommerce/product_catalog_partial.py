class ProductCatalog:
    def __init__(self):
        self.products = {}

    def add_product(self, product_id: str, name: str, price: float, stock: int, category: str):
        # Partial implementation: only checks stock
        if stock < 0:
            raise ValueError("Stock cannot be negative")
        self.products[product_id] = {"name": name, "price": price, "stock": stock, "category": category}
