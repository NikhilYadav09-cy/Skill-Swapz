package in.skillswap;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {
    @Bean
    PasswordEncoder passwordEncoder() {
        // BCrypt has a 72-byte input limit. Reject oversized inputs on both paths.
        return new BCryptPasswordEncoder(12) {
            @Override
            public boolean matches(CharSequence raw, String encoded) {
                return raw != null && raw.toString().getBytes(StandardCharsets.UTF_8).length <= 72
                        && super.matches(raw, encoded);
            }
        };
    }

    @Bean
    SecurityFilterChain studentSecurity(HttpSecurity http) throws Exception {
        // Keep Spring Security's CSRF filter enabled, including for login and logout.
        http.authorizeHttpRequests(rules -> rules
                .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                .requestMatchers(HttpMethod.GET, "/", "/index.html", "/assets/**", "/style.css",
                        "/auth.css", "/app.js", "/auth.js", "/skills.js", "/icons.js",
                        "/api/auth/session").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/auth/register").anonymous()
                .anyRequest().hasRole("STUDENT"))
            .requestCache(cache -> cache.disable())
            .sessionManagement(session -> session.sessionFixation(fixation -> fixation.changeSessionId()))
            .formLogin(form -> form
                .loginPage("/").loginProcessingUrl("/api/auth/login")
                .usernameParameter("email")
                .successHandler((request, response, user) -> response.setStatus(204))
                .failureHandler((request, response, error) ->
                        error(response, 401, "Email or password is incorrect.")))
            .logout(logout -> logout.logoutUrl("/api/auth/logout")
                .invalidateHttpSession(true).clearAuthentication(true)
                .deleteCookies("SKILLSWAPSESSION")
                .logoutSuccessHandler((request, response, user) -> response.setStatus(204)))
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, error) ->
                        error(response, 401, "Please sign in to continue."))
                .accessDeniedHandler((request, response, error) ->
                        error(response, 403, "Your session has changed. Refresh and try again.")))
            .headers(headers -> headers.contentSecurityPolicy(csp -> csp.policyDirectives(
                    "default-src 'self'; img-src 'self' data:; object-src 'none'; "
                    + "frame-ancestors 'none'; base-uri 'none'; form-action 'self'")));
        return http.build();
    }

    private static void error(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }
}
