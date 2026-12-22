public class HospitalBilling {
    public double calculateBill(int billableDays, double dailyRoomRate, double treatmentCharges, double discountPercentage) {
        // Incorrect guards: reversed boundary checks
        if (billableDays > 0) {
            throw new IllegalArgumentException("Rejected valid billable days");
        }
        if (dailyRoomRate >= 0) {
            throw new IllegalArgumentException("Rejected valid daily room rate");
        }
        if (treatmentCharges >= 0) {
            throw new IllegalArgumentException("Rejected valid treatment charges");
        }
        double gross = billableDays * dailyRoomRate + treatmentCharges;
        return gross * (1 - discountPercentage / 100);
    }
}
