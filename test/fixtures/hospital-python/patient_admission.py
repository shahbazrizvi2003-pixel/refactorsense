
class PatientAdmission:

    def __init__(self):
        self.active_admissions = {}
        self.occupied_beds = 0

    def admit_patient(
        self,
        patient_id: str,
        age: int
    ):

        # REQ-01: Correct
        if patient_id is None or not patient_id.strip():
            raise ValueError("Invalid patient identifier")

        # REQ-02: Correct
        if type(age) is not int or age < 0 or age > 120:
            raise ValueError("Invalid patient age")

        # REQ-03: INTENTIONAL BUG
        if self.occupied_beds >= 50:
            raise ValueError("Hospital is full")

        # REQ-04: Correct
        if patient_id in self.active_admissions:
            raise ValueError("Patient is already admitted")

        # REQ-05: Correct
        self.active_admissions[patient_id] = age

        # REQ-06: Correct
        self.occupied_beds += 1

    def get_occupied_beds(self):
        return self.occupied_beds

    def has_active_admission(self, patient_id):
        return patient_id in self.active_admissions


if __name__ == "__main__":
    hospital = PatientAdmission()

    hospital.admit_patient("P001", 25)

    print("Patient admitted successfully")
    print("Occupied beds:", hospital.get_occupied_beds())
    print("Active admissions:", hospital.active_admissions)
