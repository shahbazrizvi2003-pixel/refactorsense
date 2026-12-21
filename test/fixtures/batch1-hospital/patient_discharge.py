class PatientDischarge:

    def __init__(self):
        self.active_admissions = {
            "P001": 25,
            "P002": 40
        }
        self.occupied_beds = 2

    def discharge_patient(
        self,
        patient_id: str,
        doctor_approved: bool,
        outstanding_balance: float
    ):
        if patient_id is None or not patient_id.strip():
            raise ValueError("Invalid patient identifier")

        if patient_id not in self.active_admissions:
            raise ValueError("Patient is not admitted")

        if not doctor_approved:
            raise ValueError("Doctor approval required")

        if outstanding_balance > 0:
            raise ValueError("Outstanding balance must be cleared")

        del self.active_admissions[patient_id]

        self.occupied_beds -= 1

    def get_occupied_beds(self):
        return self.occupied_beds

    def has_active_admission(self, patient_id):
        return patient_id in self.active_admissions


if __name__ == "__main__":
    hospital = PatientDischarge()
    hospital.discharge_patient("P001", True, 0.0)
    print("Patient discharged successfully")
    print("Occupied beds:", hospital.get_occupied_beds())
