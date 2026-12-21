package in.skillswap;

import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;

@Service
public class SkillMatcher {
    // Ignore capitalisation and repeated spaces, but never match Java with JavaScript.
    private String normalise(String text) {
        return text.strip().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    private boolean contains(List<String> values, String wanted) {
        return values.stream().anyMatch(value -> normalise(value).equals(normalise(wanted)));
    }

    public boolean canTeach(Profile me, Listing other) {
        return contains(me.teach(), other.wants());
    }

    public boolean wantLesson(Profile me, Listing other) {
        return contains(me.learn(), other.skill()) || contains(me.learn(), other.title());
    }

    public boolean isMatch(Profile me, Listing other) {
        return canTeach(me, other) && wantLesson(me, other);
    }

    public List<Listing> matches(Profile me, List<Listing> offers) {
        return offers.stream().filter(offer -> isMatch(me, offer)).toList();
    }
}
