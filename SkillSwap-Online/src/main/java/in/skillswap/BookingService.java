package in.skillswap;

import java.time.*;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import in.skillswap.StudentStore.Session;

@Service
public class BookingService {
    public static final int COST = 10;
    public static final ZoneId CAMPUS = ZoneId.of("Asia/Kolkata");
    private final StudentStore store;
    private final Catalogue catalogue;
    private final SkillMatcher matcher;

    public BookingService(StudentStore store, Catalogue catalogue, SkillMatcher matcher) {
        this.store = store;
        this.catalogue = catalogue;
        this.matcher = matcher;
    }

    public static List<Integer> hours(String availability) {
        return switch (availability) {
            case "Morning" -> List.of(8, 9, 10, 11);
            case "Evening" -> List.of(17, 18, 19, 20);
            case "Weekend" -> List.of(10, 11, 16, 17);
            default -> List.of();
        };
    }

    // Recheck the time on the server even if the browser already filtered it.
    private void checkSlot(Listing teacher, long time) {
        var slot = Instant.ofEpochMilli(time).atZone(CAMPUS);
        var today = LocalDate.now(CAMPUS);
        var day = slot.toLocalDate();
        boolean weekend = day.getDayOfWeek().getValue() >= 6;
        if (!day.isAfter(today) || day.isAfter(today.plusDays(14))
                || slot.getMinute() != 0 || slot.getSecond() != 0 || slot.getNano() != 0
                || !hours(teacher.availability()).contains(slot.getHour())
                || (teacher.availability().equals("Weekend") && !weekend)) {
            throw new ResponseStatusException(BAD_REQUEST, "Pick an offered time in the next 14 days.");
        }
        if (store.sessions().stream().anyMatch(s -> s.time() == time)) {
            throw new ResponseStatusException(CONFLICT, "You already have a booking at this time.");
        }
    }

    private Session upcoming(long start) {
        var session = store.sessions().stream().filter(s -> s.time() == start).findFirst()
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Booking not found."));
        if (start <= System.currentTimeMillis()) {
            throw new ResponseStatusException(CONFLICT, "This session has already started.");
        }
        return session;
    }

    @Transactional
    public void book(int id, long time, boolean paid) {
        store.lockLearner();
        var teacher = catalogue.find(id);
        checkSlot(teacher, time);
        if (paid) {
            if (store.balance() < COST) {
                throw new ResponseStatusException(CONFLICT, "Not enough credits.");
            }
            store.adjustBalance(-COST, teacher.title());
        } else if (!matcher.canTeach(store.profile(), teacher)) {
            throw new ResponseStatusException(CONFLICT, "You must offer " + teacher.wants() + " for this swap.");
        }
        store.insert(new Session(id, time, paid));
    }

    @Transactional
    public void reschedule(long oldTime, long newTime) {
        store.lockLearner();
        var old = upcoming(oldTime);
        checkSlot(catalogue.find(old.id()), newTime);
        store.remove(oldTime);
        store.insert(new Session(old.id(), newTime, old.paid()));
    }

    @Transactional
    public void cancel(long time) {
        store.lockLearner();
        var old = upcoming(time);
        store.remove(time);
        if (old.paid()) store.adjustBalance(COST, "Refund · " + catalogue.find(old.id()).title());
    }
}
