package in.skillswap;

// One teaching offer, with the skill this teacher wants in return.
public record Listing(int id, String title, String skill, String category,
                      String name, String wants, double rating, int reviews,
                      String level, String availability, String bio) {
}
