import java.util.ArrayList;
import java.util.List;
import java.util.HashMap;        // RS-Q04: imported but never used
import java.util.LinkedList;     // RS-Q04: imported but never used

/**
 * Student Grade Management System
 * Manages student records, calculates grades, generates reports.
 *
 * NOTE: This file intentionally contains bad practices
 * so RefactorSense can demonstrate all 10 rules failing.
 */
public class StudentGradeManager {

    List<String>  studentNames  = new ArrayList<>();
    List<Integer> studentMarks  = new ArrayList<>();
    List<String>  failedStudents = new ArrayList<>();

    // RS-Q06: 6 parameters — exceeds max of 4
    public void addStudent(String name, int marks, String grade,
                           String subject, String teacher, int year) {
        studentNames.add(name);
        studentMarks.add(marks);
    }

    // RS-Q07: 11 branches — complexity exceeds 10
    public String calculateGrade(int marks) {
        if (marks >= 90) {
            return "A+";
        } else if (marks >= 80) {
            return "A";
        } else if (marks >= 70) {
            return "B+";
        } else if (marks >= 60) {
            return "B";
        } else if (marks >= 55) {
            return "C+";
        } else if (marks >= 50) {
            return "C";
        } else if (marks >= 45) {
            return "D+";
        } else if (marks >= 40) {
            return "D";
        } else if (marks >= 33) {
            return "E";
        } else if (marks >= 20) {
            return "F";
        } else {
            return "F-";
        }
    }

    // RS-Q02: method body exceeds 30 lines
    public String generateReport() {

        // RS-P03: wrapper types declared locally, updated inside loops
        Integer totalMarks   = 0;
        Integer passCount    = 0;
        Long    reportLength = 0L;

        String report  = "";
        String summary = "";
        failedStudents.clear();

        for (int i = 0; i < studentNames.size(); i++) {
            String name  = studentNames.get(i);
            int    marks = studentMarks.get(i);
            String grade = calculateGrade(marks);

            // RS-P01: String built with + inside loop
            report = report + "Student: " + name
                   + " | Marks: " + marks
                   + " | Grade: " + grade + "\n";

            // RS-P03: Integer updated inside loop — autoboxing on every step
            totalMarks = totalMarks + marks;

            // RS-Q01: nesting goes 4 levels deep
            if (marks >= 33) {                                     // depth 1
                passCount = passCount + 1;                         // RS-P03
                for (int j = 0; j < failedStudents.size(); j++) { // depth 2
                    if (failedStudents.get(j).equals(name)) {      // depth 3
                        while (failedStudents.contains(name)) {    // depth 4 — RS-Q01
                            failedStudents.remove(name);           // RS-P02
                        }
                    }
                }
            } else {
                // RS-P02: contains() inside the outer for loop
                if (!failedStudents.contains(name)) {
                    failedStudents.add(name);
                }
                // RS-P01: summary string built with + inside loop
                summary = summary + name + " failed with " + marks + "\n";
            }

            // RS-Q05: magic number 50
            if (marks > 50) {
                reportLength = reportLength + 1L;
            }
        }

        // RS-Q05: magic numbers 33 and 100
        double average    = totalMarks / 33;
        double percentage = (double) passCount / 100;

        report = report + "\n--- Summary ---\n";
        report = report + "Total    : " + studentNames.size()   + "\n";
        report = report + "Passed   : " + passCount             + "\n";
        report = report + "Failed   : " + failedStudents.size() + "\n";
        report = report + "Average  : " + average               + "\n";
        report = report + "Pass %   : " + percentage            + "\n";
        report = report + summary;

        return report;
    }

    // RS-Q03: empty catch block
    public void saveReport(String filename, String content) {
        try {
            if (filename == null || filename.isEmpty()) {
                throw new IllegalArgumentException("Filename cannot be empty");
            }
            System.out.println("Saved to: " + filename);
        } catch (IllegalArgumentException e) {
            // RS-Q03: exception silently swallowed — nothing logged or handled
        }
    }

    public static void main(String[] args) {
        StudentGradeManager mgr = new StudentGradeManager();

        mgr.addStudent("Ali",    45, "D+", "Math", "Mr. Khan", 2024);
        mgr.addStudent("Sara",   78, "B+", "Math", "Mr. Khan", 2024);
        mgr.addStudent("Ahmed",  29, "F",  "Math", "Mr. Khan", 2024);
        mgr.addStudent("Fatima", 91, "A+", "Math", "Ms. Noor", 2024);
        mgr.addStudent("Hassan", 55, "C+", "Math", "Ms. Noor", 2024);
        mgr.addStudent("Zara",   38, "E",  "Math", "Mr. Khan", 2024);
        mgr.addStudent("Omar",   66, "B",  "Math", "Ms. Noor", 2024);
        mgr.addStudent("Hina",   82, "A",  "Math", "Mr. Khan", 2024);

        System.out.println(mgr.generateReport());

        mgr.saveReport("grades_2024.txt", "report");
        mgr.saveReport("", "report"); // triggers the empty-catch path
    }
}
