package in.skillswap;

import java.util.List;

// Account credentials never form part of the profile JSON.
public record Profile(String name, List<String> teach, List<String> learn) {}
