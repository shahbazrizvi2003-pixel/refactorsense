import java.util.ArrayList;
import java.util.List;
import java.util.HashMap;        // RS-Q04: imported but never used
import java.util.LinkedList;     // RS-Q04: imported but never used

/**
 * StudentGradeManager.java
 * A real Java program that manages student grades.
 * Intentionally written with bad practices — fails ALL 10 rules.
 *
 * RS-P01  String concat in loop
 * RS-P02  contains() in loop
 * RS-P03  Autoboxing (Integer) in loop
 * RS-Q01  Nesting depth 4
 * RS-Q02  Method > 30 lines
 * RS-Q03  Empty catch block
 * RS-Q04  Unused imports (HashMap, LinkedList)
 * RS-Q05  Magic numbers (33, 50, 90, 80...)
 * RS-Q06  6 parameters in addStudent()
 * RS-Q07  Complexity 11 in calculateGrade()
 */
public class StudentGradeManager {

    List<String>  studentNames   = new ArrayList<>();
    List<Integer> studentMarks   = new ArrayList<>();
    List<String>  failedStudents = new ArrayList<>();

    // RS-Q06: 6 parameters
    public void addStudent(String name, int marks, String grade,
                           String subject, String teacher, int year) {
        studentNames.add(name);
        studentMarks.add(marks);
    }

    // RS-Q07: complexity 11
    public String calculateGrade(int marks) {
        if      (marks >= 90) return "A+";
        else if (marks >= 80) return "A";
        else if (marks >= 70) return "B+";
        else if (marks >= 60) return "B";
        else if (marks >= 55) return "C+";
        else if (marks >= 50) return "C";
        else if (marks >= 45) return "D+";
        else if (marks >= 40) return "D";
        else if (marks >= 33) return "E";
        else if (marks >= 20) return "F";
        else                  return "F-";
    }

    // RS-Q02: method > 30 lines
    public String generateReport() {
        // RS-P03: wrapper Integer updated in loop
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

            // RS-P01: String + in loop
            report = report + "Student: " + name + " | Marks: " + marks + " | Grade: " + grade + "\n";

            // RS-P03: Integer updated in loop
            totalMarks = totalMarks + marks;

            // RS-Q01: nesting depth 4
            if (marks >= 33) {
                passCount = passCount + 1;
                for (int j = 0; j < failedStudents.size(); j++) {
                    if (failedStudents.get(j).equals(name)) {
                        while (failedStudents.contains(name)) {   // RS-P02
                            failedStudents.remove(name);
                        }
                    }
                }
            } else {
                if (!failedStudents.contains(name)) {             // RS-P02
                    failedStudents.add(name);
                }
                summary = summary + name + " failed with " + marks + "\n";
            }

            // RS-Q05: magic numbers 50
            if (marks > 50) reportLength = reportLength + 1L;
        }

        // RS-Q05: magic number 33
        double average = totalMarks / 33;

        report = report + "\n--- Summary ---\n";
        report = report + "Total   : " + studentNames.size()   + "\n";
        report = report + "Passed  : " + passCount             + "\n";
        report = report + "Failed  : " + failedStudents.size() + "\n";
        report = report + "Average : " + average               + "\n";
        report = report + summary;
        return report;
    }

    // RS-Q03: empty catch
    public void saveReport(String filename, String content) {
        try {
            if (filename == null || filename.isEmpty())
                throw new IllegalArgumentException("Empty filename");
            System.out.println("Saved to: " + filename);
        } catch (IllegalArgumentException e) {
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
        System.out.println(mgr.generateReport());
        mgr.saveReport("grades.txt", "report");
    }
}
