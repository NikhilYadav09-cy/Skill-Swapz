package in.skillswap;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;

@Service
public class Accounts implements UserDetailsService {
    private final JdbcTemplate sql;
    private final PasswordEncoder passwords;

    public Accounts(JdbcTemplate sql, PasswordEncoder passwords) {
        this.sql = sql;
        this.passwords = passwords;
    }

    static String canonical(String email) {
        return email.strip().toLowerCase(Locale.ROOT);
    }

    @Override
    public UserDetails loadUserByUsername(String email) {
        return sql.query("SELECT id,email,password_hash FROM students WHERE email=?",
                (rs, i) -> new StudentPrincipal(rs.getString(1), rs.getString(2), rs.getString(3)),
                canonical(email)).stream().findFirst()
                .orElseThrow(() -> new UsernameNotFoundException("Invalid sign-in"));
    }

    @Transactional
    public void register(String name, String email, String password) {
        if (password.isBlank() || password.codePointCount(0,password.length()) < 12
                || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(BAD_REQUEST, "Use at least 12 characters and at most 72 UTF-8 bytes.");
        }
        String owner = UUID.randomUUID().toString();
        String hash = passwords.encode(password);
        try {
            sql.update("INSERT INTO students(id,email,password_hash,display_name,credits) VALUES (?,?,?,?,20)",
                    owner, canonical(email), hash, name.strip());
        } catch (DuplicateKeyException duplicate) {
            throw new ResponseStatusException(CONFLICT, "Cannot create this account. Try signing in or use a different email.");
        }
        sql.update("INSERT INTO credit_history(student_id,description,delta) VALUES (?,?,20)", owner, "Welcome credits");
    }
}
