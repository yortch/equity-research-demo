package com.example.equity.coverage;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

import com.example.equity.coverage.CoverageDtos.CompanyDetail;
import com.example.equity.coverage.CoverageDtos.CompanyList;
import com.example.equity.coverage.CoverageDtos.CompanySummary;
import com.example.equity.coverage.CoverageDtos.Filters;
import com.example.equity.config.ErdProperties;
import com.example.equity.web.ApiException;
import com.example.equity.web.ApiException.FieldError;

import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/companies")
public class CoverageController {

    private static final Set<String> LIST_PARAMETERS = Set.of("sector", "rating", "sort");
    private static final Pattern TICKER = Pattern.compile("^[A-Z]{1,5}$");

    private final CompanyRepository repository;
    private final ErdProperties props;

    public CoverageController(CompanyRepository repository, ErdProperties props) {
        this.repository = repository;
        this.props = props;
    }

    @GetMapping
    public CompanyList list(@RequestParam MultiValueMap<String, String> query) {
        List<FieldError> errors = new ArrayList<>();
        query.keySet().stream().filter(k -> !LIST_PARAMETERS.contains(k)).sorted()
                .forEach(k -> errors.add(new FieldError(k, "Unknown parameter. Allowed: rating, sector, sort.")));

        Sector sector = single(query, "sector", errors)
                .map(v -> parseEnum(Sector.class, v, "sector", errors)).orElse(null);
        Rating rating = single(query, "rating", errors)
                .map(v -> parseEnum(Rating.class, v, "rating", errors)).orElse(null);
        String sort = single(query, "sort", errors).orElse(SortKey.DEFAULT);
        Optional<Comparator<Company>> comparator = SortKey.parse(sort);
        if (comparator.isEmpty()) {
            errors.add(new FieldError("sort", "Must be one of: " + SortKey.allowedValues() + "."));
        }
        if (!errors.isEmpty()) {
            throw ApiException.invalid(errors);
        }

        List<CompanySummary> items = repository.find(sector, rating).stream()
                .sorted(comparator.get())
                .map(CompanySummary::of)
                .toList();
        return new CompanyList(items.size(), sort, new Filters(sector, rating), items);
    }

    @GetMapping("/{ticker}")
    public CompanyDetail get(@PathVariable String ticker) {
        if (!TICKER.matcher(ticker).matches()) {
            throw ApiException.invalid(List.of(new FieldError("ticker", "Must match ^[A-Z]{1,5}$.")));
        }
        return repository.findByTicker(ticker).map(CompanyDetail::of)
                .orElseThrow(() -> ApiException.companyNotFound(ticker, props.datasetId()));
    }

    private static Optional<String> single(MultiValueMap<String, String> query, String name, List<FieldError> errors) {
        List<String> values = query.get(name);
        if (values == null || values.isEmpty()) {
            return Optional.empty();
        }
        if (values.size() > 1) {
            errors.add(new FieldError(name, "Must be supplied at most once."));
            return Optional.empty();
        }
        return Optional.of(values.getFirst());
    }

    private static <E extends Enum<E>> E parseEnum(Class<E> type, String value, String name, List<FieldError> errors) {
        return Arrays.stream(type.getEnumConstants()).filter(e -> e.name().equals(value)).findFirst()
                .orElseGet(() -> {
                    errors.add(new FieldError(name, "Must be one of: "
                            + String.join(", ", Arrays.stream(type.getEnumConstants()).map(Enum::name).toList()) + "."));
                    return null;
                });
    }
}
