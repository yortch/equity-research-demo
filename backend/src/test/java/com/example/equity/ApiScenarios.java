package com.example.equity;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.StreamSupport;

import javax.sql.DataSource;

import com.atlassian.oai.validator.OpenApiInteractionValidator;
import com.atlassian.oai.validator.model.Request;
import com.atlassian.oai.validator.model.SimpleResponse;
import com.atlassian.oai.validator.report.ValidationReport;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Behaviour every database engine must exhibit for the synthetic TEST dataset. Concrete subclasses pick
 * the engine (H2 or real PostgreSQL). Every response is validated against api/openapi.yaml, and coverage
 * responses plus a row-level fixture digest are compared with one golden file shared by both engines.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
public abstract class ApiScenarios {

    static final Path GOLDEN = Path.of("src/test/resources/golden/synthetic-test-v1.json");
    static final List<String> GOLDEN_REQUESTS = List.of(
            "/api/v1/companies",
            "/api/v1/companies?sort=-ticker",
            "/api/v1/companies?sort=name",
            "/api/v1/companies?sort=-name",
            "/api/v1/companies?sort=price",
            "/api/v1/companies?sort=-price",
            "/api/v1/companies?sort=targetPrice",
            "/api/v1/companies?sort=-targetPrice",
            "/api/v1/companies?sector=Financials",
            "/api/v1/companies?rating=BUY&sort=-price",
            "/api/v1/companies?sector=Financials&rating=HOLD",
            "/api/v1/companies?sector=Energy&rating=HOLD",
            "/api/v1/companies?sector=technology",
            "/api/v1/companies?q=delta",
            "/api/v1/companies?q=%20AURX%20",
            "/api/v1/companies?q=bank&sector=Financials&sort=-name",
            "/api/v1/companies?q=zzz",
            "/api/v1/companies?q=%20%20",
            "/api/v1/companies?sector=Energy&sector=Energy",
            "/api/v1/companies?foo=bar",
            "/api/v1/companies?sort=upside",
            "/api/v1/companies/AURX",
            "/api/v1/companies/FNXA",
            "/api/v1/companies/ZZZZ",
            "/api/v1/companies/aurx",
            "/api/v1/companies/AURX/history",
            "/api/v1/companies/HRBR/history",
            "/api/v1/companies/ZZZZ/history",
            "/api/v1/companies/aurx/history",
            "/api/v1/companies/AURX/history?unexpected=value",
            "/api/v1/companies/AURX/history?unexpected=",
            "/api/v1/companies/AURX/history?unexpected=one&unexpected=two");

    static final JsonMapper JSON = JsonMapper.builder().build();
    static final HttpClient HTTP = HttpClient.newHttpClient();
    static OpenApiInteractionValidator contract;

    @LocalServerPort
    int port;

    @Autowired
    DataSource dataSource;

    /** Engine name reported by /environment for this run. */
    protected abstract String expectedEngine();

    protected abstract String expectedEnvironment();

    @BeforeAll
    static void loadContract() {
        String path = System.getProperty("erd.contract.path", "../api/openapi.yaml");
        contract = OpenApiInteractionValidator.createForSpecificationUrl(Path.of(path).toUri().toString()).build();
    }

    record Reply(int status, String contentType, JsonNode body) {
    }

    Reply get(String pathAndQuery) throws IOException, InterruptedException {
        HttpResponse<String> r = HTTP.send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + pathAndQuery)).GET().build(),
                HttpResponse.BodyHandlers.ofString());
        String contentType = r.headers().firstValue("Content-Type").orElse("");
        String path = pathAndQuery.split("\\?")[0];
        if (!path.equals("/api/v1/nope")) {
            ValidationReport report = contract.validateResponse(path, Request.Method.GET,
                    SimpleResponse.Builder.status(r.statusCode()).withContentType(contentType).withBody(r.body()).build());
            assertThat(report.getMessages()).as("contract violations for " + pathAndQuery).isEmpty();
        }
        return new Reply(r.statusCode(), contentType, JSON.readTree(r.body()));
    }

    static List<String> tickers(Reply reply) {
        return StreamSupport.stream(reply.body().get("items").spliterator(), false)
                .map(n -> n.get("ticker").asString()).toList();
    }

    @Test
    void defaultListIsSortedByTickerAndComplete() throws Exception {
        Reply r = get("/api/v1/companies");
        assertThat(r.status()).isEqualTo(200);
        assertThat(r.body().get("count").asInt()).isEqualTo(14);
        assertThat(r.body().get("sort").asString()).isEqualTo("ticker");
        assertThat(r.body().get("filters").get("sector").isNull()).isTrue();
        assertThat(tickers(r)).containsExactly("AURX", "BLMD", "CRSK", "DLTA", "DLTB", "EMBR", "FNXA", "GLWS",
                "HRBR", "IVRY", "JADE", "KLVN", "LMWL", "MOSS");
    }

    @Test
    void filtersAreExactAndCombinedWithAnd() throws Exception {
        assertThat(tickers(get("/api/v1/companies?sector=Financials"))).containsExactly("DLTB", "HRBR", "IVRY");
        assertThat(tickers(get("/api/v1/companies?sector=Financials&rating=HOLD"))).containsExactly("HRBR", "IVRY");
        Reply empty = get("/api/v1/companies?sector=Energy&rating=HOLD");
        assertThat(empty.status()).isEqualTo(200);
        assertThat(empty.body().get("count").asInt()).isZero();
        assertThat(empty.body().get("items")).isEmpty();
    }

    @Test
    void searchMatchesTickerOrNameSubstringCaseInsensitively() throws Exception {
        assertThat(tickers(get("/api/v1/companies?q=aur"))).containsExactly("AURX");
        assertThat(tickers(get("/api/v1/companies?q=%20AURX%20"))).containsExactly("AURX");
        // Matches the name of both Delta companies, including the lower-case "delta Quarry Labs"; tickers match too.
        assertThat(tickers(get("/api/v1/companies?q=DELTA"))).containsExactly("DLTA", "DLTB");
        assertThat(tickers(get("/api/v1/companies?q=dlt"))).containsExactly("DLTA", "DLTB");
        assertThat(tickers(get("/api/v1/companies?q=%20Harbor%20Point%20"))).containsExactly("HRBR");
        // LIKE wildcards are literal characters.
        assertThat(tickers(get("/api/v1/companies?q=%25"))).isEmpty();
        assertThat(tickers(get("/api/v1/companies?q=_"))).isEmpty();
        Reply none = get("/api/v1/companies?q=zzz");
        assertThat(none.status()).isEqualTo(200);
        assertThat(none.body().get("count").asInt()).isZero();
        assertThat(none.body().get("items")).isEmpty();
    }

    @Test
    void searchCombinesWithFiltersAndSortWithTieBreak() throws Exception {
        assertThat(tickers(get("/api/v1/companies?q=delta&sector=Financials"))).containsExactly("DLTB");
        assertThat(tickers(get("/api/v1/companies?q=delta&rating=BUY"))).containsExactly("DLTB");
        assertThat(tickers(get("/api/v1/companies?q=delta&sector=Energy"))).isEmpty();
        assertThat(tickers(get("/api/v1/companies?q=l&sort=-price&sector=Industrials")))
                .containsExactly("DLTA", "JADE");
        // DLTA and DLTB tie on price; the ticker ascending tie-break holds in both directions.
        assertThat(tickers(get("/api/v1/companies?q=delta&sort=price"))).containsExactly("DLTA", "DLTB");
        assertThat(tickers(get("/api/v1/companies?q=delta&sort=-price"))).containsExactly("DLTA", "DLTB");
        assertThat(tickers(get("/api/v1/companies?q=delta&sort=name"))).containsExactly("DLTB", "DLTA");
        assertThat(tickers(get("/api/v1/companies?q=delta&sort=-name"))).containsExactly("DLTA", "DLTB");
    }

    @Test
    void invalidSearchIsRejectedAndOtherParameterRulesStillApply() throws Exception {
        for (String blank : List.of("", "%20", "%20%20%09")) {
            Reply r = get("/api/v1/companies?q=" + blank);
            assertThat(r.status()).as(blank).isEqualTo(400);
            assertThat(r.body().get("code").asString()).isEqualTo("INVALID_PARAMETER");
            assertThat(r.body().get("errors").get(0).get("parameter").asString()).isEqualTo("q");
        }
        assertThat(get("/api/v1/companies?q=" + "a".repeat(80)).status()).isEqualTo(200);
        assertThat(get("/api/v1/companies?q=%20" + "a".repeat(80) + "%20").status()).isEqualTo(200);
        Reply tooLong = get("/api/v1/companies?q=" + "a".repeat(81));
        assertThat(tooLong.status()).isEqualTo(400);
        assertThat(tooLong.body().get("errors").get(0).get("parameter").asString()).isEqualTo("q");

        Reply repeated = get("/api/v1/companies?q=a&q=b");
        assertThat(repeated.status()).isEqualTo(400);
        assertThat(repeated.body().get("errors").get(0).get("parameter").asString()).isEqualTo("q");
        assertThat(get("/api/v1/companies?q=a&foo=bar").body().get("errors").get(0).get("parameter").asString())
                .isEqualTo("foo");
        assertThat(get("/api/v1/companies?q=%20&sector=technology").body().get("errors")).hasSize(2);
    }

    @Test
    void nameSortIgnoresDatabaseCollation() throws Exception {
        // "delta Quarry Labs" sorts among the D names; a byte-order (C) collation would put it last.
        assertThat(tickers(get("/api/v1/companies?sort=name")))
                .containsSubsequence("CRSK", "DLTB", "DLTA", "EMBR")
                .endsWith("MOSS");
    }

    @Test
    void tiesAreBrokenByTickerAscendingInBothDirections() throws Exception {
        assertThat(tickers(get("/api/v1/companies?sort=price"))).containsSubsequence("DLTA", "DLTB");
        assertThat(tickers(get("/api/v1/companies?sort=-price"))).containsSubsequence("DLTA", "DLTB");
        assertThat(tickers(get("/api/v1/companies?sort=-price")).getFirst()).isEqualTo("FNXA");
        assertThat(tickers(get("/api/v1/companies?sort=price")).getFirst()).isEqualTo("GLWS");
    }

    @Test
    void moneyIsTwoDigitDecimalString() throws Exception {
        Reply r = get("/api/v1/companies/FNXA");
        assertThat(r.body().get("price").isString()).isTrue();
        assertThat(r.body().get("price").asString()).isEqualTo("1200000000.00");
        assertThat(get("/api/v1/companies/GLWS").body().get("price").asString()).isEqualTo("0.01");
        assertThat(get("/api/v1/companies/EMBR").body().get("price").asString()).isEqualTo("3.00");
    }

    @Test
    void invalidParametersReturnProblemDetails() throws Exception {
        Reply badSector = get("/api/v1/companies?sector=technology");
        assertThat(badSector.status()).isEqualTo(400);
        assertThat(badSector.contentType()).startsWith("application/problem+json");
        assertThat(badSector.body().get("code").asString()).isEqualTo("INVALID_PARAMETER");
        assertThat(badSector.body().get("errors").get(0).get("parameter").asString()).isEqualTo("sector");

        assertThat(get("/api/v1/companies?sector=Energy&sector=Energy").status()).isEqualTo(400);
        assertThat(get("/api/v1/companies?sector=").status()).isEqualTo(400);
        assertThat(get("/api/v1/companies?foo=bar").body().get("errors").get(0).get("parameter").asString()).isEqualTo("foo");
        assertThat(get("/api/v1/companies?sort=upside").body().get("errors").get(0).get("parameter").asString()).isEqualTo("sort");
        assertThat(get("/api/v1/companies?rating=buy&sort=bad").body().get("errors")).hasSize(2);
    }

    @Test
    void companyDetailAndErrors() throws Exception {
        Reply ok = get("/api/v1/companies/AURX");
        assertThat(ok.status()).isEqualTo(200);
        assertThat(ok.body().get("analyst").asString()).isEqualTo("Test Analyst A");

        Reply missing = get("/api/v1/companies/ZZZZ");
        assertThat(missing.status()).isEqualTo(404);
        assertThat(missing.body().get("code").asString()).isEqualTo("COMPANY_NOT_FOUND");

        Reply malformed = get("/api/v1/companies/aurx");
        assertThat(malformed.status()).isEqualTo(400);
        assertThat(malformed.body().get("errors").get(0).get("parameter").asString()).isEqualTo("ticker");
    }

    @Test
    void ratingHistoryIsNewestFirstAndPreservesDecimalStrings() throws Exception {
        Reply aurora = get("/api/v1/companies/AURX/history");
        assertThat(aurora.status()).isEqualTo(200);
        assertThat(aurora.body()).hasSize(3);
        assertThat(aurora.body().get(0).get("effectiveDate").asString()).isEqualTo("2026-11-28");
        assertThat(aurora.body().get(0).get("rating").asString()).isEqualTo("BUY");
        assertThat(aurora.body().get(0).get("targetPrice").asString()).isEqualTo("101.00");
        assertThat(aurora.body().get(1).get("effectiveDate").asString()).isEqualTo("2025-08-20");
        assertThat(aurora.body().get(1).get("rating").asString()).isEqualTo("HOLD");
        assertThat(aurora.body().get(2).get("effectiveDate").asString()).isEqualTo("2025-01-15");
        assertThat(aurora.body().get(2).get("rating").asString()).isEqualTo("SELL");

        Reply downgrade = get("/api/v1/companies/HRBR/history");
        assertThat(downgrade.body().get(0).get("rating").asString()).isEqualTo("HOLD");
        assertThat(downgrade.body().get(1).get("rating").asString()).isEqualTo("BUY");
        assertThat(downgrade.body().get(1).get("targetPrice").asString()).isEqualTo("72.00");
    }

    @Test
    void everyCompanyHasAHistoryEntryMatchingItsCurrentResearch() throws Exception {
        Reply coverage = get("/api/v1/companies");
        for (JsonNode company : coverage.body().get("items")) {
            String ticker = company.get("ticker").asString();
            Reply history = get("/api/v1/companies/" + ticker + "/history");
            assertThat(history.body()).as(ticker).isNotEmpty();
            JsonNode latest = history.body().get(0);
            assertThat(latest.get("effectiveDate").asString()).isEqualTo(company.get("lastUpdated").asString());
            assertThat(latest.get("rating").asString()).isEqualTo(company.get("rating").asString());
            assertThat(latest.get("targetPrice").asString()).isEqualTo(company.get("targetPrice").asString());
        }
    }

    @Test
    void ratingHistoryValidatesTickerAndRejectsQueryParameters() throws Exception {
        Reply missing = get("/api/v1/companies/ZZZZ/history");
        assertThat(missing.status()).isEqualTo(404);
        assertThat(missing.body().get("code").asString()).isEqualTo("COMPANY_NOT_FOUND");

        Reply malformed = get("/api/v1/companies/aurx/history");
        assertThat(malformed.status()).isEqualTo(400);
        assertThat(malformed.body().get("code").asString()).isEqualTo("INVALID_PARAMETER");
        assertThat(malformed.body().get("errors").get(0).get("parameter").asString()).isEqualTo("ticker");

        Reply unknown = get("/api/v1/companies/AURX/history?unexpected=value");
        assertThat(unknown.status()).isEqualTo(400);
        assertThat(unknown.body().get("errors").get(0).get("parameter").asString()).isEqualTo("unexpected");

        Reply empty = get("/api/v1/companies/AURX/history?unexpected=");
        assertThat(empty.status()).isEqualTo(400);
        assertThat(empty.body().get("code").asString()).isEqualTo("INVALID_PARAMETER");

        Reply repeated = get("/api/v1/companies/AURX/history?unexpected=one&unexpected=two");
        assertThat(repeated.status()).isEqualTo(400);
        assertThat(repeated.body().get("errors")).hasSize(2);
        assertThat(repeated.body().get("errors").get(1).get("message").asString())
                .isEqualTo("Must be supplied at most once.");
    }

    @Test
    void unknownEndpointIsProblem404() throws Exception {
        Reply r = get("/api/v1/nope");
        assertThat(r.status()).isEqualTo(404);
        assertThat(r.body().get("code").asString()).isEqualTo("NOT_FOUND");
    }

    @Test
    void environmentAndHealthIdentifyTheTarget() throws Exception {
        Reply env = get("/api/v1/environment");
        assertThat(env.body().get("environment").asString()).isEqualTo(expectedEnvironment());
        assertThat(env.body().get("databaseEngine").asString()).isEqualTo(expectedEngine());
        assertThat(env.body().get("datasetId").asString()).isEqualTo("synthetic-test-v1");
        assertThat(env.body().get("companyCount").asInt()).isEqualTo(14);

        Reply health = get("/api/v1/health");
        assertThat(health.status()).isEqualTo(200);
        assertThat(health.body().get("database").asString()).isEqualTo("UP");
    }

    /** Same fixture + same requests must give byte-for-byte equivalent JSON on every engine. */
    @Test
    void responsesAndFixtureMatchSharedGoldenFile() throws Exception {
        ObjectNode actual = JSON.createObjectNode();
        actual.put("fixtureDigest", fixtureDigest());
        ObjectNode responses = actual.putObject("responses");
        for (String request : GOLDEN_REQUESTS) {
            Reply r = get(request);
            ObjectNode entry = responses.putObject(request);
            entry.put("status", r.status());
            entry.set("body", r.body());
        }
        if (Boolean.getBoolean("erd.golden.update")) {
            Files.writeString(GOLDEN, JSON.writerWithDefaultPrettyPrinter().writeValueAsString(actual) + "\n");
        }
        JsonNode golden = JSON.readTree(Files.readString(GOLDEN));
        assertThat(actual.get("fixtureDigest")).isEqualTo(golden.get("fixtureDigest"));
        for (String request : GOLDEN_REQUESTS) {
            assertThat(actual.get("responses").get(request)).as(request).isEqualTo(golden.get("responses").get(request));
        }
    }

    /** Row-level digest of the loaded fixture using engine-neutral value formatting. */
    String fixtureDigest() throws Exception {
        StringBuilder canonical = new StringBuilder();
        try (Connection c = dataSource.getConnection(); Statement st = c.createStatement();
             ResultSet rs = st.executeQuery("SELECT ticker, name, sector, rating, price, target_price, currency, "
                     + "last_updated, analyst, coverage_initiated, thesis FROM company")) {
            Map<String, String> rows = new java.util.TreeMap<>();
            while (rs.next()) {
                Map<String, String> row = new LinkedHashMap<>();
                row.put("ticker", rs.getString(1));
                row.put("name", rs.getString(2));
                row.put("sector", rs.getString(3));
                row.put("rating", rs.getString(4));
                row.put("price", rs.getBigDecimal(5).toPlainString());
                row.put("target_price", rs.getBigDecimal(6).toPlainString());
                row.put("currency", rs.getString(7));
                row.put("last_updated", rs.getObject(8, java.time.LocalDate.class).toString());
                row.put("analyst", rs.getString(9));
                row.put("coverage_initiated", rs.getObject(10, java.time.LocalDate.class).toString());
                row.put("thesis", rs.getString(11));
                assertThat(rs.getBigDecimal(5).scale()).isEqualTo(2);
                rows.put(rs.getString(1), row.toString());
            }
            rows.values().forEach(v -> canonical.append(v).append('\n'));
        }
        try (Connection c = dataSource.getConnection(); Statement st = c.createStatement();
             ResultSet rs = st.executeQuery("SELECT ticker, effective_date, rating, target_price "
                     + "FROM rating_history ORDER BY ticker, effective_date")) {
            while (rs.next()) {
                canonical.append("rating_history:")
                        .append(rs.getString(1)).append('|')
                        .append(rs.getObject(2, java.time.LocalDate.class)).append('|')
                        .append(rs.getString(3)).append('|')
                        .append(rs.getBigDecimal(4).toPlainString()).append('\n');
                assertThat(rs.getBigDecimal(4).scale()).isEqualTo(2);
            }
        }
        byte[] hash = MessageDigest.getInstance("SHA-256").digest(canonical.toString().getBytes(StandardCharsets.UTF_8));
        return HexFormat.of().formatHex(hash);
    }

    static BigDecimal money(String s) {
        return new BigDecimal(s);
    }
}
