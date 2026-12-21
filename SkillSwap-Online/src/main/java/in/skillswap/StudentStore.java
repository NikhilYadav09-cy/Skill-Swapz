package in.skillswap;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Repository
public class StudentStore {
    public record Entry(String name, int delta) {}
    public record Session(int id, long time, boolean paid) {}
    public record Message(int id, long time, String text) {}

    private final JdbcTemplate sql;

    public StudentStore(JdbcTemplate sql) {
        this.sql = sql;
    }

    // Every query gets its owner from Spring Security. The client only supplies
    // the listing ID or time, never the owner of the record.
    private String owner() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !auth.isAuthenticated() || !(auth.getPrincipal() instanceof StudentPrincipal user)) {
            throw new AccessDeniedException("Sign in first.");
        }
        return user.studentId();
    }

    public void lockLearner() {
        sql.queryForObject("SELECT id FROM students WHERE id=? FOR UPDATE", String.class, owner());
    }

    public Profile profile() {
        String name = sql.queryForObject("SELECT display_name FROM students WHERE id=?", String.class, owner());
        return new Profile(name, skills("teach"), skills("learn"));
    }

    private List<String> skills(String kind) {
        return sql.queryForList("SELECT skill FROM student_skills WHERE student_id=? AND kind=? ORDER BY position_no",
                String.class, owner(), kind);
    }

    private void insertSkills(String kind, List<String> values) {
        if (values == null || values.isEmpty() || values.size() > 25)
            throw new ResponseStatusException(BAD_REQUEST, "Enter 1 to 25 skills per section.");
        for (String value : values) {
            if (value == null || value.isBlank() || value.length() > 32)
                throw new ResponseStatusException(BAD_REQUEST, "Each skill needs 1 to 32 characters.");
            sql.update("INSERT INTO student_skills(student_id,kind,skill) VALUES (?,?,?)", owner(), kind, value.strip());
        }
    }

    @Transactional
    public void saveProfile(Profile profile) {
        if (profile.name() == null || profile.name().isBlank() || profile.name().length() > 42)
            throw new ResponseStatusException(BAD_REQUEST, "Enter a name with 1 to 42 characters.");
        lockLearner();
        sql.update("UPDATE students SET display_name=? WHERE id=?", profile.name().strip(), owner());
        sql.update("DELETE FROM student_skills WHERE student_id=?", owner());
        insertSkills("teach", profile.teach());
        insertSkills("learn", profile.learn());
    }

    public int balance() {
        return sql.queryForObject("SELECT credits FROM students WHERE id=?", Integer.class, owner());
    }

    public void adjustBalance(int delta, String description) {
        sql.update("UPDATE students SET credits=credits+? WHERE id=?", delta, owner());
        sql.update("INSERT INTO credit_history(student_id,description,delta) VALUES (?,?,?)", owner(), description, delta);
    }

    public List<Entry> activity() {
        return sql.query("SELECT description,delta FROM credit_history WHERE student_id=? ORDER BY entry_id DESC",
                (row, index) -> new Entry(row.getString(1), row.getInt(2)), owner());
    }

    public List<Session> sessions() {
        return sql.query("SELECT listing_id,start_ms,paid FROM student_bookings WHERE student_id=? ORDER BY start_ms",
                (row, index) -> new Session(row.getInt(1), row.getLong(2), row.getBoolean(3)), owner());
    }

    public void insert(Session session) {
        sql.update("INSERT INTO student_bookings(student_id,start_ms,listing_id,paid) VALUES (?,?,?,?)",
                owner(), session.time(), session.id(), session.paid());
    }

    public void remove(long time) {
        sql.update("DELETE FROM student_bookings WHERE student_id=? AND start_ms=?", owner(), time);
    }

    public List<Integer> saved() {
        return sql.queryForList("SELECT listing_id FROM student_favourites WHERE student_id=? ORDER BY saved_order DESC",
                Integer.class, owner());
    }

    @Transactional
    public void setSaved(int id, boolean saved) {
        lockLearner();
        sql.update("DELETE FROM student_favourites WHERE student_id=? AND listing_id=?", owner(), id);
        if (saved) sql.update("INSERT INTO student_favourites(student_id,listing_id) VALUES (?,?)", owner(), id);
    }

    public List<Message> messages() {
        return sql.query("SELECT listing_id,sent_ms,body FROM student_messages WHERE student_id=? ORDER BY message_id",
                (row, index) -> new Message(row.getInt(1), row.getLong(2), row.getString(3)), owner());
    }

    public void addMessage(int id, String text) {
        if (text == null || text.isBlank() || text.length() > 1200)
            throw new ResponseStatusException(BAD_REQUEST, "Enter 1 to 1200 characters.");
        sql.update("INSERT INTO student_messages(student_id,listing_id,sent_ms,body) VALUES (?,?,?,?)",
                owner(), id, System.currentTimeMillis(), text.strip());
    }
}
