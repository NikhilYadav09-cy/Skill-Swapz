package in.skillswap;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.*;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

// These tests use an isolated in-memory DB. The executable uses MySQL.
@SpringBootTest(properties = {
    "spring.datasource.url=jdbc:h2:mem:accounts;MODE=MySQL;DB_CLOSE_DELAY=-1",
    "spring.datasource.username=sa", "spring.datasource.password="
})
@AutoConfigureMockMvc
@Transactional
class SkillSwapTests {
    @Autowired MockMvc http;
    @Autowired Catalogue catalogue;
    @Autowired SkillMatcher matcher;
    @Autowired JdbcTemplate sql;
    @Autowired PasswordEncoder encoder;
    private final String testPassword = UUID.randomUUID().toString();
    private final String alice = "alice@example.org";
    private final String bob = "bob@example.org";

    long tomorrow(int hour) {
        var zone = BookingService.CAMPUS;
        return LocalDate.now(zone).plusDays(1).atTime(hour, 0).atZone(zone).toInstant().toEpochMilli();
    }

    private ResultActions register(String name, String email, String password) throws Exception {
        String body = """
                {"name":"%s","email":"%s","password":"%s"}
                """.formatted(name, email, password);
        return http.perform(post("/api/auth/register").with(csrf()).contentType("application/json").content(body));
    }

    private MockHttpSession signup(String name, String email) throws Exception {
        register(name,email,testPassword).andExpect(status().isCreated());
        return (MockHttpSession) http.perform(post("/api/auth/login").with(csrf())
                .param("email",email.toUpperCase()).param("password",testPassword))
                .andExpect(status().isNoContent()).andReturn().getRequest().getSession(false);
    }

    private ResultActions dashboard(MockHttpSession session) throws Exception {
        return http.perform(get("/api/dashboard").session(session)).andExpect(status().isOk());
    }

    private void profile(MockHttpSession session) throws Exception {
        http.perform(put("/api/profile").with(csrf()).session(session).contentType("application/json")
            .content("""
                    {"name":"Alice","teach":["Java"],"learn":["Video Editing"]}
                    """)).andExpect(status().isNoContent());
    }

    private void book(MockHttpSession session, int id, long time, boolean paid, int code) throws Exception {
        String body = """
                {"id":%d,"time":%d,"paid":%s}
                """.formatted(id, time, paid);
        http.perform(post("/api/sessions").session(session).with(csrf()).contentType("application/json")
                .content(body)).andExpect(status().is(code));
    }

    @Test void bothDirectionsMustMatch() {
        var rahul = catalogue.find(2);
        assertTrue(matcher.isMatch(new Profile("Me",List.of(" JAVA "),List.of("video  editing")),rahul));
        assertFalse(matcher.isMatch(new Profile("Me",List.of("JavaScript"),List.of("Video Editing")),rahul));
        assertFalse(matcher.isMatch(new Profile("Me",List.of("Java"),List.of("Spanish")),rahul));
    }

    @Test void unauthenticatedRequestsAndMissingTokensAreRejected() throws Exception {
        http.perform(get("/")).andExpect(status().isOk());
        http.perform(get("/api/auth/session")).andExpect(jsonPath("$.authenticated").value(false))
                .andExpect(jsonPath("$.token").isNotEmpty());
        for (String path : List.of("/api/dashboard","/api/listings","/api/matches"))
            http.perform(get(path)).andExpect(status().isUnauthorized());
        for (String path : List.of("/api/auth/register","/api/auth/login","/api/auth/logout"))
            http.perform(post(path)).andExpect(status().isForbidden());
        http.perform(put("/api/saved/0").session(signup("Alice",alice))).andExpect(status().isForbidden());
    }

    @Test void invalidRegistrationLeavesNoAccount() throws Exception {
        register("Alice",alice,"short").andExpect(status().isBadRequest());
        register("  ",alice,testPassword).andExpect(status().isBadRequest());
        register("Alice","invalid",testPassword).andExpect(status().isBadRequest());
        register("Alice",alice,"é".repeat(40)).andExpect(status().isBadRequest());
        assertEquals(0,sql.queryForObject("SELECT COUNT(*) FROM students",Integer.class));
    }

    @Test void normalisedEmailIsUniqueAndPasswordIsEncoded() throws Exception {
        register("Alice",alice,testPassword).andExpect(status().isCreated());
        String hash=sql.queryForObject("SELECT password_hash FROM students WHERE email=?",String.class,alice);
        assertNotEquals(testPassword,hash);
        assertTrue(encoder.matches(testPassword,hash));
        register("Alice","  ALICE@EXAMPLE.ORG  ",testPassword).andExpect(status().isConflict());
        assertEquals(1,sql.queryForObject("SELECT COUNT(*) FROM credit_history",Integer.class));
    }

    @Test void failedLoginAndLogoutDoNotAllowAccess() throws Exception {
        var session=signup("Alice",alice);
        http.perform(post("/api/auth/login").with(csrf()).param("email",alice).param("password","incorrect"))
                .andExpect(status().isUnauthorized());
        dashboard(session).andExpect(jsonPath("$.wallet").value(20))
                .andExpect(jsonPath("$.profile.password").doesNotExist());
        http.perform(post("/api/auth/logout").session(session).with(csrf())).andExpect(status().isNoContent());
        assertTrue(session.isInvalid());
        http.perform(get("/api/dashboard")).andExpect(status().isUnauthorized());
    }

    @Test void matchingApiAndFreeSwap() throws Exception {
        var s=signup("Alice",alice);
        profile(s);
        http.perform(get("/api/matches").session(s).param("teach","Java").param("learn","Video Editing"))
                .andExpect(jsonPath("$[0].name").value("Rahul Verma"));
        book(s,2,tomorrow(17),false,201);
        dashboard(s).andExpect(jsonPath("$.matches[0]").value(2)).andExpect(jsonPath("$.wallet").value(20));
    }

    @Test void independentProfilesMessagesFavouritesAndBookings() throws Exception {
        var a=signup("Alice",alice);
        var b=signup("Bob",bob);
        profile(a);
        http.perform(put("/api/saved/2").session(a).with(csrf())).andExpect(status().isNoContent());
        http.perform(post("/api/messages/2").session(a).with(csrf()).contentType("application/json")
                .content("{\"text\":\"Private practice note\"}")).andExpect(status().isCreated());
        book(a,2,tomorrow(18),true,201);
        dashboard(b).andExpect(jsonPath("$.profile.name").value("Bob"))
                .andExpect(jsonPath("$.messages").isEmpty()).andExpect(jsonPath("$.saved").isEmpty())
                .andExpect(jsonPath("$.sessions").isEmpty()).andExpect(jsonPath("$.profile.teach").isEmpty())
                .andExpect(jsonPath("$.activity.length()").value(1)).andExpect(jsonPath("$.wallet").value(20));
        http.perform(delete("/api/sessions/"+tomorrow(18)).session(b).with(csrf())).andExpect(status().isNotFound());
        http.perform(put("/api/sessions/"+tomorrow(18)).session(b).with(csrf()).contentType("application/json")
                .content("{\"time\":"+tomorrow(19)+"}")).andExpect(status().isNotFound());
        http.perform(delete("/api/saved/2").session(b).with(csrf())).andExpect(status().isNoContent());
        book(b,0,tomorrow(18),true,201);
        dashboard(a).andExpect(jsonPath("$.profile.name").value("Alice"))
                .andExpect(jsonPath("$.messages[0].text").value("Private practice note"))
                .andExpect(jsonPath("$.saved[0]").value(2)).andExpect(jsonPath("$.sessions[0].id").value(2))
                .andExpect(jsonPath("$.wallet").value(10));
    }

    @Test void reschedulingDoesNotChargeTwiceAndCancellationRefunds() throws Exception {
        var a=signup("Alice",alice);
        book(a,2,tomorrow(18),true,201);
        http.perform(put("/api/sessions/"+tomorrow(18)).session(a).with(csrf()).contentType("application/json")
                .content("{\"time\":"+tomorrow(19)+"}")).andExpect(status().isNoContent());
        dashboard(a).andExpect(jsonPath("$.wallet").value(10));
        http.perform(delete("/api/sessions/"+tomorrow(19)).session(a).with(csrf())).andExpect(status().isNoContent());
        dashboard(a).andExpect(jsonPath("$.wallet").value(20)).andExpect(jsonPath("$.sessions").isEmpty());
    }

    @Test void conflictsAndInsufficientCredits() throws Exception {
        var a=signup("Alice",alice);
        book(a,2,tomorrow(17),true,201);
        book(a,0,tomorrow(17),true,409);
        dashboard(a).andExpect(jsonPath("$.wallet").value(10));
        book(a,2,tomorrow(18),true,201);
        book(a,2,tomorrow(19),true,409);
        dashboard(a).andExpect(jsonPath("$.wallet").value(0)).andExpect(jsonPath("$.sessions.length()").value(2));
    }

    @Test void invalidTimesAndUnsupportedSwapsAreRejected() throws Exception {
        var a=signup("Alice",alice);
        book(a,2,0L,true,400);
        book(a,2,tomorrow(11),true,400);
        book(a,9,tomorrow(17),false,409);
        dashboard(a).andExpect(jsonPath("$.wallet").value(20)).andExpect(jsonPath("$.sessions").isEmpty());
    }
}
