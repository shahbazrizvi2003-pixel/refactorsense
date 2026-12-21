"""
PatientDischarge Module (MOD-03)

RECONSTRUCTION: This file is a reconstruction, not the original. 
Created during investigation and may not match the originally intended design.

Python module for handling patient discharge operations in the hospital system.
Implements discharge logic with entry guards and state management.
"""


class PatientDischarge:
    """Handles patient discharge operations."""
    
    def __init__(self):
        """Initialize the discharge manager."""
        self.activeAdmissions = {}
        self.dischargedPatients = []
    
    def has_active_admission(self, patientId):
        """Check if patient has an active admission."""
        return patientId in self.activeAdmissions
    
    def discharge_patient(self, patientId, doctorApproval, outstandingBalance):
        """
        Discharge a patient from the hospital.
        
        Entry guards:
        1. patientId must not be None or blank (REQ-13)
        2. Patient must have an active admission (REQ-14)
        3. Doctor must have approved discharge (REQ-15)
        4. Outstanding balance must be zero (REQ-16)
        
        Args:
            patientId: The patient identifier
            doctorApproval: Boolean indicating doctor approval
            outstandingBalance: Remaining balance to pay
            
        Raises:
            ValueError: If any entry guard condition fails
        """
        
        # REQ-13: Reject discharge if patientId is missing or blank
        if patientId is None or not patientId.strip():
            raise ValueError("Patient identifier cannot be missing or blank")
        
        # REQ-14: Reject discharge if patient has no active admission
        if not self.has_active_admission(patientId):
            raise ValueError("Patient has no active admission")
        
        # REQ-15: Reject discharge unless doctor has approved
        if not doctorApproval:
            raise ValueError("Doctor approval is required for discharge")
        
        # REQ-16: Reject discharge if outstanding balance is greater than zero
        if outstandingBalance != 0:
            raise ValueError("Outstanding balance must be zero")
        
        # REQ-17: Remove patient from active admissions (state update)
        admission = self.activeAdmissions.pop(patientId)
        self.dischargedPatients.append({
            'patientId': patientId,
            'admission': admission,
            'dischargeTime': None  # Normally would be datetime.now()
        })
        
        # REQ-18: Decrease occupied bed count by exactly one
        # (This would typically update a shared hospital state)
        return True
