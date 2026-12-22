public class HospitalBilling {
    public double calculateBill(int billableDays, double dailyRoomRate, double treatmentCharges, double discountPercentage) {
        if (billableDays <= 0) {
            throw new IllegalArgumentException("Billable days must be positive");
        }
        if (dailyRoomRate < 0) {
            throw new IllegalArgumentException("Daily room rate cannot be negative");
        }
        if (treatmentCharges < 0) {
            throw new IllegalArgumentException("Treatment charges cannot be negative");
        }
        double gross = billableDays * dailyRoomRate + treatmentCharges;
        return gross * (1 - discountPercentage / 100);
    }
}
