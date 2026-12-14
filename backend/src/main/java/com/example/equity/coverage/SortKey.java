package com.example.equity.coverage;

import java.util.Arrays;
import java.util.Comparator;
import java.util.Locale;
import java.util.Optional;

/**
 * Sort keys from the contract. Ordering is computed in Java, not SQL, so it is identical on H2 and
 * PostgreSQL regardless of database collation. Ties are always broken by ticker ascending.
 */
public enum SortKey {
    TICKER("ticker", Comparator.comparing(c -> lower(c.ticker()))),
    NAME("name", Comparator.comparing(c -> lower(c.name()))),
    PRICE("price", Comparator.comparing(Company::price)),
    TARGET_PRICE("targetPrice", Comparator.comparing(Company::targetPrice));

    public static final String DEFAULT = "ticker";
    private static final Comparator<Company> TIE_BREAK = Comparator.comparing(Company::ticker);

    private final String apiName;
    private final Comparator<Company> comparator;

    SortKey(String apiName, Comparator<Company> comparator) {
        this.apiName = apiName;
        this.comparator = comparator;
    }

    /** Parses "key" or "-key"; returns empty for anything not in the contract. */
    public static Optional<Comparator<Company>> parse(String raw) {
        boolean descending = raw.startsWith("-");
        String name = descending ? raw.substring(1) : raw;
        return Arrays.stream(values())
                .filter(k -> k.apiName.equals(name))
                .findFirst()
                .map(k -> (descending ? k.comparator.reversed() : k.comparator).thenComparing(TIE_BREAK));
    }

    public static String allowedValues() {
        return String.join(", ", Arrays.stream(values()).flatMap(k -> java.util.stream.Stream.of(k.apiName, "-" + k.apiName)).toList());
    }

    // String.compareTo compares UTF-16 code units; for the BMP-only data allowed here this equals code point order.
    private static String lower(String s) {
        return s.toLowerCase(Locale.ROOT);
    }
}
