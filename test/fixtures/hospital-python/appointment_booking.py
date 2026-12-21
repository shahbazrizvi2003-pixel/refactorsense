
class AppointmentBooking:

    def __init__(self):
        self.appointments = {}

    def book_appointment(
        self,
        patient_id: str,
        doctor_id: str,
        duration: int,
        start_hour: int
    ):

        # REQ-07: Validate patient identifier
        if patient_id is None or not patient_id.strip():
            raise ValueError("Invalid patient identifier")

        # REQ-08: Validate doctor identifier
        if doctor_id is None or not doctor_id.strip():
            raise ValueError("Invalid doctor identifier")

        # REQ-09: Duration between 15 and 60 minutes
        if duration < 15 or duration > 60:
            raise ValueError("Invalid appointment duration")

        # REQ-10: Start hour between 9 and 16
        if type(start_hour) is not int or start_hour < 9 or start_hour >= 17:
            raise ValueError("Invalid appointment start hour")

        slot_key = (doctor_id, start_hour)

        # REQ-11: Prevent duplicate doctor slot booking
        if slot_key in self.appointments:
            raise ValueError("Doctor slot already booked")

        # REQ-12: Add exactly one appointment record
        self.appointments[slot_key] = {
            "patient_id": patient_id,
            "doctor_id": doctor_id,
            "duration": duration,
            "start_hour": start_hour
        }

    def get_appointment_count(self):
        return len(self.appointments)


if __name__ == "__main__":

    booking = AppointmentBooking()

    booking.book_appointment("P001", "D001", 30, 10)

    print("Appointment booked successfully")
    print("Total appointments:", booking.get_appointment_count())
    print("Appointments:", booking.appointments)
