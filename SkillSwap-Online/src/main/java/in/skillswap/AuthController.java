package in.skillswap;

import java.util.Map;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final Accounts accounts;

    public AuthController(Accounts accounts) {
        this.accounts = accounts;
    }

    public record Registration(
            @NotBlank @Size(max=42) String name,
            @NotBlank @Email @Size(max=254) @Pattern(regexp="^[!-~]+@[A-Za-z0-9.-]+[.][a-zA-Z]{2,}$") String email,
            @NotNull @Size(max=72) String password) {
        public Registration {
            if (email != null) email = Accounts.canonical(email);
        }

        @Override public String toString() { return "Registration[redacted]"; }
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public void register(@Valid @RequestBody Registration form) {
        accounts.register(form.name(), form.email(), form.password());
    }

    // Spring rotates CSRF tokens on successful login and logout.
    @GetMapping("/session")
    public Map<String,Object> session(@AuthenticationPrincipal StudentPrincipal student, CsrfToken csrf) {
        return Map.of("authenticated", student != null, "email", student == null ? "" : student.getUsername(),
                "token", csrf.getToken(), "header", csrf.getHeaderName());
    }
}
