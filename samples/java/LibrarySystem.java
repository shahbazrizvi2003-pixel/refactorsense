import java.util.ArrayList;
import java.util.List;
import java.util.HashMap;      // RS-Q04: imported but never used
import java.io.IOException;    // RS-Q04: imported but never used

/**
 * LibrarySystem.java — a realistic student assignment.
 * Models a simple library with books and members.
 *
 * Expected failures:
 *   RS-P01  string += in buildCatalogue loop
 *   RS-P03  Integer copiesCheckedOut updated in loop
 *   RS-Q02  generateReport() body exceeds 30 lines
 *   RS-Q03  empty catch in loadBooks()
 *   RS-Q04  HashMap and IOException imported, never used
 *   RS-Q05  magic numbers: 7, 14, 500
 *   RS-Q06  addBook() has 5 parameters
 */
public class LibrarySystem {

    private List<String> bookTitles   = new ArrayList<>();
    private List<String> bookAuthors  = new ArrayList<>();
    private List<Integer> bookCopies  = new ArrayList<>();
    private List<String> memberNames  = new ArrayList<>();

    // RS-Q06: 5 parameters
    public void addBook(String title, String author, int copies,
                        String isbn, String genre) {
        bookTitles.add(title);
        bookAuthors.add(author);
        bookCopies.add(copies);
    }

    public void addMember(String name) {
        memberNames.add(name);
    }

    // RS-Q02: method body > 30 lines
    // RS-P01: string concat in loop
    // RS-P03: Integer updated in loop
    // RS-Q05: magic numbers 7, 14
    public String generateReport() {
        String report    = "";
        String overdue   = "";

        // RS-P03: wrapper Integer used as counter
        Integer totalCopies = 0;
        Integer checkedOut  = 0;

        for (int i = 0; i < bookTitles.size(); i++) {
            String  title  = bookTitles.get(i);
            String  author = bookAuthors.get(i);
            int     copies = bookCopies.get(i);

            // RS-P01: String concatenation inside loop
            report = report + "[" + (i + 1) + "] " + title
                   + " by " + author + " — " + copies + " copies\n";

            // RS-P03: wrapper updated in loop
            totalCopies = totalCopies + copies;

            // RS-Q05: magic number 7 and 14
            if (copies < 1) {
                checkedOut = checkedOut + 1;
                overdue = overdue + title + " overdue by 7 days\n";
            } else if (copies == 1) {
                overdue = overdue + title + " due in 14 days\n";
            }
        }

        // RS-Q05: magic number 500
        if (totalCopies > 500) {
            report = report + "Large collection detected\n";
        }

        report = report + "\n--- Summary ---\n";
        report = report + "Books       : " + bookTitles.size()  + "\n";
        report = report + "Members     : " + memberNames.size() + "\n";
        report = report + "Total copies: " + totalCopies        + "\n";
        report = report + "Checked out : " + checkedOut         + "\n";
        report = report + "\nOverdue:\n" + overdue;

        return report;
    }

    // RS-Q03: empty catch
    public void loadBooks(String filename) {
        try {
            // simulate file loading
            if (filename == null) throw new IllegalArgumentException("null filename");
            System.out.println("Loading from: " + filename);
        } catch (IllegalArgumentException e) {
            // swallowed — RS-Q03
        }
    }

    public String buildCatalogue() {
        String catalogue = "";
        for (String title : bookTitles) {
            catalogue = catalogue + "- " + title + "\n";  // RS-P01
        }
        return catalogue;
    }

    public static void main(String[] args) {
        LibrarySystem lib = new LibrarySystem();

        lib.addBook("Clean Code",        "Robert Martin", 3, "978-0132350884", "Programming");
        lib.addBook("The Pragmatic Programmer", "Hunt & Thomas", 2, "978-0135957059", "Programming");
        lib.addBook("Design Patterns",   "Gang of Four",  1, "978-0201633610", "Programming");
        lib.addBook("Refactoring",       "Martin Fowler", 0, "978-0134757599", "Programming");

        lib.addMember("Ali");
        lib.addMember("Sara");
        lib.addMember("Ahmed");

        lib.loadBooks("library.dat");
        System.out.println(lib.generateReport());
        System.out.println(lib.buildCatalogue());
    }
}
