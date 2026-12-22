public class HospitalBilling {
    public double calculateBill(int billableDays, double dailyRoomRate, double treatmentCharges, double discountPercentage) {
        // Partial implementation: only checks billableDays
        if (billableDays <= 0) {
            throw new IllegalArgumentException("Billable days must be positive");
        }
        double gross = billableDays * dailyRoomRate + treatmentCharges;
        return gross * (1 - discountPercentage / 100);
    }
}
