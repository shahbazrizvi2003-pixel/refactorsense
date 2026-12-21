# Hospital Management System

## Description
Demonstration project for requirement-driven static validation.

## Problem statement
Prevent invalid admissions, appointment conflicts and incorrect billing.

## Actors
- ACT-01 | Receptionist | Manages admissions and appointments
- ACT-02 | Doctor | Authorizes discharge

## Modules
- MOD-01 | Patient admission | Patient admission workflow
- MOD-02 | Appointment booking | Appointment booking workflow
- MOD-03 | Patient discharge | Patient discharge workflow
- MOD-04 | Billing | Billing workflow

## Requirements
- REQ-01 | MOD-01 | userStory | As a receptionist I want to admit patients
- REQ-02 | MOD-01 | businessRule | Maximum capacity is 50 beds
- REQ-03 | MOD-01 | acceptanceCriterion | Reject duplicate active admissions
- REQ-04 | MOD-01 | precondition | Patient identifier is present
- REQ-05 | MOD-01 | postcondition | Successful admission records the patient
- REQ-06 | MOD-02 | useCase | Book a patient appointment
- REQ-07 | MOD-02 | acceptanceCriterion | Reject duplicate appointment bookings
- REQ-08 | MOD-02 | alternativeFlow | Reject unavailable time slots
- REQ-09 | MOD-03 | businessRule | Only admitted patients may be discharged
- REQ-10 | MOD-03 | mainFlow | Release the occupied bed after authorized discharge
- REQ-11 | MOD-04 | constraint | Total must not be negative
- REQ-12 | MOD-04 | nonFunctional | Billing errors must be reported clearly
