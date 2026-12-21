/**
 * Hospital Admission System - Sample implementation for requirement-driven validation
 * 
 * Requirements implemented:
 * - REQ-02: Maximum capacity is 50 beds
 * - REQ-04: Patient identifier is present
 * - REQ-11: Total must not be negative
 */
public class HospitalAdmissionSystem {
    private int currentAdmissions = 0;
    private int totalBilled = 0;

    /**
     * Admit a patient to the hospital
     * 
     * Requirements validated:
     * - REQ-02: Check currentAdmissions < 50 (capacity guard)
     * - REQ-04: Check patientIdentifier != null (identity guard)
     */
    public void admitPatient(String patientIdentifier, int currentAdmissions) {
        // REQ-02: Maximum capacity is 50 beds - check with correct variable name
        if (currentAdmissions >= 50) {
            throw new IllegalStateException("Hospital is at capacity");
        }
        
        // REQ-04: Patient identifier is present
        if (patientIdentifier == null) {
            throw new IllegalArgumentException("Patient identifier is required");
        }
        
        // Record the admission
        this.currentAdmissions++;
    }

    /**
     * Process billing for patient services
     * 
     * Requirements validated:
     * - REQ-11: Total must not be negative
     */
    public void recordBillingTransaction(int amount) {
        // REQ-11: Total must not be negative - with correct variable name and operator
        if (totalBilled + amount < 0) {
            throw new IllegalArgumentException("Total billing cannot be negative");
        }
        
        totalBilled += amount;
    }

    public int getCurrentAdmissions() {
        return currentAdmissions;
    }

    public int getTotalBilled() {
        return totalBilled;
    }

    public static void main(String[] args) {
        HospitalAdmissionSystem system = new HospitalAdmissionSystem();
        
        // Valid admission
        system.admitPatient("P001", 25);
        
        // Valid billing
        system.recordBillingTransaction(500);
    }
}
