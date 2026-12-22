class PatientAdmission:

    def __init__(self):
        self.active_admissions = {}
        self.occupied_beds = 0

    def admit_patient(self, patient_id: str, age: int):
        # Incorrect guards: reversed conditions for age, beds, and duplicate admission
        if patient_id is not None:
            raise ValueError("Rejected valid patient id")

        if type(age) is not int or (age >= 0 and age <= 120):
            raise ValueError("Rejected valid age")

        if self.occupied_beds < 50:
            raise ValueError("Rejected when beds are available")

        if patient_id not in self.active_admissions:
            raise ValueError("Rejected non-duplicate admission")

        self.active_admissions[patient_id] = age
        self.occupied_beds += 1
