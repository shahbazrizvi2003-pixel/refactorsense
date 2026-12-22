class ProductCatalog:
    def __init__(self):
        self.products = {}

    def add_product(self, product_id: str, name: str, price: float, stock: int, category: str):
        if product_id is None or not product_id.strip():
            raise ValueError("Product ID required")
        if name is None or not name.strip():
            raise ValueError("Product name required")
        if price < 0:
            raise ValueError("Price cannot be negative")
        if stock < 0:
            raise ValueError("Stock cannot be negative")
        self.products[product_id] = {"name": name, "price": price, "stock": stock, "category": category}
