# Library Management System

## Description
University and public library operations system covering cataloging, member registration, loan circulation, reservation holds, and overdue fine assessment. Prepared strictly for requirement-driven static validation with no implementation code or predefined test cases.

## Problem statement
Libraries frequently experience inconsistent catalog entries, duplicate member registrations, over-limit book checkouts, duplicate or unbounded reservation holds, and invalid overdue fine assessments. Preventing these rule violations statically before code executes reduces operational errors, billing disputes, and lost collection inventory.

## Actors
- ACT-01 | Librarian | Manages book checkouts, returns, renewals, and member loan eligibility
- ACT-02 | Library Member | Borrows, returns, and reserves books and pays overdue fines
- ACT-03 | Catalog Specialist | Registers, updates, and retires bibliographic records and physical copies
- ACT-04 | Finance Clerk | Assesses overdue fines, processes waivers, and reconciles fine payments

## Modules
- MOD-01 | Book Cataloging | Manages bibliographic entries, ISBNs, copy counts, and shelf categories
- MOD-02 | Member Registration | Manages patron accounts, borrowing limits, and membership status
- MOD-03 | Loan Circulation | Handles book checkouts, returns, renewals, and active loan tracking
- MOD-04 | Reservation Queue | Manages hold requests, waitlist ordering, and pickup notifications
- MOD-05 | Fine Assessment | Calculates overdue fines, records payments, and enforces balance limits

## Requirements
- LIB-01 | MOD-01 | useCase | Register a new book title and its available copies in the library catalog
- LIB-02 | MOD-01 | precondition | Book ISBN must not be null or empty when registering a catalog entry
- LIB-03 | MOD-01 | businessRule | Total copy count must be greater than zero when adding a new title
- LIB-04 | MOD-01 | acceptanceCriterion | Reject catalog entries whose shelf category is not one of: fiction, nonfiction, reference, periodical, children
- LIB-05 | MOD-02 | useCase | Register a new library member account and assign a borrowing tier
- LIB-06 | MOD-02 | precondition | Member identifier must be present before activating a membership account
- LIB-07 | MOD-02 | businessRule | Member age must be at least 5 years to open an independent borrowing card
- LIB-08 | MOD-02 | acceptanceCriterion | Reject duplicate active member registrations with the same email address
- LIB-09 | MOD-03 | useCase | Issue an available book copy to an eligible library member
- LIB-10 | MOD-03 | businessRule | Active loan count must not exceed the member borrowing limit of 5 books
- LIB-11 | MOD-03 | precondition | Loan duration days must be greater than zero and at most 30 days
- LIB-12 | MOD-03 | postcondition | Successful checkout decreases available copies by 1 and creates one active loan record
- LIB-13 | MOD-04 | useCase | Place a reservation hold on a book title that currently has no available copies
- LIB-14 | MOD-04 | alternativeFlow | Reject reservation requests if the requested title is already reserved by the same member
- LIB-15 | MOD-04 | businessRule | Queue capacity must not exceed 10 pending reservations per book title
- LIB-16 | MOD-04 | acceptanceCriterion | Reject hold cancellation when the reservation identifier is missing or blank
- LIB-17 | MOD-05 | useCase | Assess overdue fines when a borrowed book is returned past its due date
- LIB-18 | MOD-05 | businessRule | Overdue fine amount must not be negative
- LIB-19 | MOD-05 | acceptanceCriterion | Reject fine payment if the payment amount is greater than the outstanding balance
- LIB-20 | MOD-05 | nonFunctional | Fine calculation errors must be reported clearly without exposing internal database details
