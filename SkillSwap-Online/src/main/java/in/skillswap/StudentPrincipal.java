package in.skillswap;

import java.util.List;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;

// Spring erases the encoded password from this principal after authentication.
public final class StudentPrincipal extends User {
    private final String studentId;

    public StudentPrincipal(String studentId, String email, String passwordHash) {
        super(email, passwordHash, List.of(new SimpleGrantedAuthority("ROLE_STUDENT")));
        this.studentId = studentId;
    }

    public String studentId() {
        return studentId;
    }
}
