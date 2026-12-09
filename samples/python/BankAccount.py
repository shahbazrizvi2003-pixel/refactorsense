"""
BankAccount.py — clean professional Python code.
Expected failures: NONE — all 8 rules should pass.

Demonstrates correct practices:
  PY-P01 PASS: "".join() used instead of string += in loops
  PY-Q01 PASS: nesting never exceeds 2
  PY-Q02 PASS: every function is short
  PY-Q03 PASS: specific exception types caught
  PY-Q04 PASS: all imports used
  PY-Q05 PASS: named constants for every threshold
  PY-Q06 PASS: no function has more than 4 parameters
  PY-Q07 PASS: low complexity
"""

from typing import List

OVERDRAFT_LIMIT = 500.0
TRANSFER_LIMIT  = 10000.0
CURRENCY        = "PKR"


class BankAccount:

    def __init__(self, owner: str, initial_balance: float) -> None:
        self.owner        = owner
        self.balance      = initial_balance
        self.transactions: List[str] = []

    def deposit(self, amount: float) -> bool:
        if amount <= 0:
            return False
        self.balance += amount
        self.transactions.append(f"Deposit: +{amount} {CURRENCY}")
        return True

    def withdraw(self, amount: float) -> bool:
        if amount <= 0:
            return False
        if self.balance - amount < -OVERDRAFT_LIMIT:
            return False
        self.balance -= amount
        self.transactions.append(f"Withdrawal: -{amount} {CURRENCY}")
        return True

    def transfer(self, target: "BankAccount", amount: float) -> bool:
        if amount > TRANSFER_LIMIT:
            return False
        if not self.withdraw(amount):
            return False
        target.deposit(amount)
        self.transactions.append(f"Transfer to {target.owner}: -{amount}")
        return True

    def get_statement(self) -> str:
        lines = [
            f"Account: {self.owner}",
            f"Balance: {self.balance} {CURRENCY}",
            "--- Transactions ---",
        ]
        for tx in self.transactions:
            lines.append(f"  {tx}")
        return "\n".join(lines)


def main() -> None:
    ali  = BankAccount("Ali",  1000.0)
    sara = BankAccount("Sara",  500.0)

    ali.deposit(200.0)
    ali.withdraw(150.0)
    ali.transfer(sara, 300.0)

    try:
        print(ali.get_statement())
        print(sara.get_statement())
    except ValueError as e:
        print(f"Statement error: {e}")


if __name__ == "__main__":
    main()
