import java.util.ArrayList;
import java.util.List;

/**
 * BankAccount.java — clean professional code.
 * Expected failures: NONE — all 10 rules should pass.
 *
 * Demonstrates correct practices:
 *   RS-P01 PASS: StringBuilder used in loops, not +
 *   RS-P02 PASS: no contains() in loops
 *   RS-P03 PASS: primitive double used, no wrapper types in loops
 *   RS-Q01 PASS: nesting never exceeds 2
 *   RS-Q02 PASS: every method is short
 *   RS-Q03 PASS: catch blocks log the error
 *   RS-Q04 PASS: all imports used
 *   RS-Q05 PASS: named constants for every threshold
 *   RS-Q06 PASS: no method has more than 4 parameters
 *   RS-Q07 PASS: low complexity
 */
public class BankAccount {

    private static final double OVERDRAFT_LIMIT  = 500.0;
    private static final double TRANSFER_LIMIT   = 10000.0;
    private static final String CURRENCY         = "PKR";

    private final String owner;
    private double balance;
    private final List<String> transactions;

    public BankAccount(String owner, double initialBalance) {
        this.owner        = owner;
        this.balance      = initialBalance;
        this.transactions = new ArrayList<>();
    }

    public boolean deposit(double amount) {
        if (amount <= 0) return false;
        balance += amount;
        transactions.add("Deposit: +" + amount + " " + CURRENCY);
        return true;
    }

    public boolean withdraw(double amount) {
        if (amount <= 0) return false;
        if (balance - amount < -OVERDRAFT_LIMIT) return false;
        balance -= amount;
        transactions.add("Withdrawal: -" + amount + " " + CURRENCY);
        return true;
    }

    public boolean transfer(BankAccount target, double amount) {
        if (amount > TRANSFER_LIMIT) return false;
        if (!withdraw(amount)) return false;
        target.deposit(amount);
        transactions.add("Transfer to " + target.owner + ": -" + amount);
        return true;
    }

    public String getStatement() {
        StringBuilder sb = new StringBuilder();
        sb.append("Account: ").append(owner).append("\n");
        sb.append("Balance: ").append(balance).append(" ").append(CURRENCY).append("\n");
        sb.append("--- Transactions ---\n");
        for (String tx : transactions) {
            sb.append("  ").append(tx).append("\n");
        }
        return sb.toString();
    }

    public double getBalance() { return balance; }
    public String getOwner()   { return owner; }

    public static void main(String[] args) {
        BankAccount ali  = new BankAccount("Ali",  1000.0);
        BankAccount sara = new BankAccount("Sara",  500.0);

        ali.deposit(200.0);
        ali.withdraw(150.0);
        ali.transfer(sara, 300.0);

        try {
            System.out.println(ali.getStatement());
            System.out.println(sara.getStatement());
        } catch (Exception e) {
            System.err.println("Statement error: " + e.getMessage());
        }
    }
}
