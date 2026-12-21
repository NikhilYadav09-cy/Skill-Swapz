package in.skillswap;

import java.util.List;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import in.skillswap.StudentStore.*;

@RestController
@RequestMapping("/api")
public class SkillSwapController {
    private final Catalogue catalogue;
    private final SkillMatcher matcher;
    private final StudentStore store;
    private final BookingService bookings;

    public SkillSwapController(Catalogue catalogue, SkillMatcher matcher,
                               StudentStore store, BookingService bookings) {
        this.catalogue = catalogue;
        this.matcher = matcher;
        this.store = store;
        this.bookings = bookings;
    }

    // First endpoint to try in a browser.
    @GetMapping("/matches")
    public List<Listing> matches(@RequestParam String teach, @RequestParam String learn) {
        if (teach.isBlank() || learn.isBlank()) {
            throw new ResponseStatusException(BAD_REQUEST, "Both skills are required.");
        }
        return matcher.matches(new Profile("Search", List.of(teach), List.of(learn)), catalogue.all());
    }

    @GetMapping("/listings")
    public List<Listing> listings() {
        return catalogue.all();
    }

    public record Dashboard(Profile profile, List<Listing> listings, List<Integer> matches,
                            List<Integer> exchangeable, List<Session> sessions, int wallet,
                            List<Entry> activity, List<Integer> saved, List<Message> messages) {}

    @GetMapping("/dashboard")
    @Transactional
    public Dashboard dashboard() {
        store.lockLearner();
        var me = store.profile();
        var all = catalogue.all();
        var matches = matcher.matches(me, all).stream().map(Listing::id).toList();
        var exchangeable = all.stream().filter(offer -> matcher.canTeach(me, offer))
                .map(Listing::id).toList();
        return new Dashboard(me, all, matches, exchangeable, store.sessions(), store.balance(),
                store.activity(), store.saved(), store.messages());
    }

    @PutMapping("/profile")
    @ResponseStatus(NO_CONTENT)
    public void profile(@RequestBody Profile profile) {
        store.saveProfile(profile);
    }

    public record NewBooking(Integer id, long time, Boolean paid) {}
    public record NewTime(long time) {}
    public record ChatText(String text) {}

    @PostMapping("/sessions")
    @ResponseStatus(CREATED)
    public void book(@RequestBody NewBooking data) {
        if (data.id() == null || data.paid() == null) {
            throw new ResponseStatusException(BAD_REQUEST, "Choose a listing and a payment method.");
        }
        bookings.book(data.id(), data.time(), data.paid());
    }

    @PutMapping("/sessions/{start}")
    @ResponseStatus(NO_CONTENT)
    public void reschedule(@PathVariable long start, @RequestBody NewTime data) {
        bookings.reschedule(start, data.time());
    }

    @DeleteMapping("/sessions/{start}")
    @ResponseStatus(NO_CONTENT)
    public void cancel(@PathVariable long start) {
        bookings.cancel(start);
    }

    @PutMapping("/saved/{id}")
    @ResponseStatus(NO_CONTENT)
    public void save(@PathVariable int id) {
        store.setSaved(catalogue.find(id).id(), true);
    }

    @DeleteMapping("/saved/{id}")
    @ResponseStatus(NO_CONTENT)
    public void unsave(@PathVariable int id) {
        store.setSaved(catalogue.find(id).id(), false);
    }

    @PostMapping("/messages/{id}")
    @ResponseStatus(CREATED)
    public void addMessage(@PathVariable int id, @RequestBody ChatText message) {
        store.addMessage(catalogue.find(id).id(), message.text());
    }
}
