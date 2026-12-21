class HospitalBilling:

    def calculate_bill(
        self,
        billable_days: int,
        daily_room_rate: float,
        treatment_charges: float,
        discount_percentage: float
    ):
        if type(billable_days) is not int or billable_days <= 0:
            raise ValueError("Invalid billable days")

        if daily_room_rate < 0:
            raise ValueError("Invalid daily room rate")

        if treatment_charges < 0:
            raise ValueError("Invalid treatment charges")

        if discount_percentage < 0 or discount_percentage > 20:
            raise ValueError("Invalid discount percentage")

        gross_bill = (
            billable_days * daily_room_rate
            + treatment_charges
        )

        final_bill = gross_bill * (1 - discount_percentage / 100)

        return final_bill


if __name__ == "__main__":
    billing = HospitalBilling()
    result = billing.calculate_bill(5, 2000, 5000, 10)
    print("Final hospital bill:", result)
