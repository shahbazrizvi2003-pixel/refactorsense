class PatientAdmission:

    def __init__(self):
        self.active_admissions = {}
        self.occupied_beds = 0

    def admit_patient(self, patient_id: str, age: int):
        # Partial implementation: only validates patient_id
        if patient_id is None or not patient_id.strip():
            raise ValueError("Invalid patient identifier")

        self.active_admissions[patient_id] = age
        self.occupied_beds += 1
