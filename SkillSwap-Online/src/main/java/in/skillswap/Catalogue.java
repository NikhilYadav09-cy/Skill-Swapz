package in.skillswap;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.util.List;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@Component
public class Catalogue {
    private final List<Listing> offers;

    public Catalogue(ObjectMapper mapper) throws IOException {
        try (var file = new ClassPathResource("listings.json").getInputStream()) {
            offers = mapper.readValue(file, new TypeReference<List<Listing>>() {});
        }
    }

    public List<Listing> all() {
        return offers;
    }

    public Listing find(int id) {
        return offers.stream().filter(p -> p.id() == id).findFirst()
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Unknown lesson"));
    }
}
