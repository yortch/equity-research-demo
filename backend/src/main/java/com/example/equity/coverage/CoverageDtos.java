package com.example.equity.coverage;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/** Wire representations defined by api/openapi.yaml. */
public final class CoverageDtos {

    private CoverageDtos() {
    }

    public record CompanySummary(String ticker, String name, Sector sector, Rating rating, String price,
            String targetPrice, String currency, String lastUpdated) {
        static CompanySummary of(Company c) {
            return new CompanySummary(c.ticker(), c.name(), c.sector(), c.rating(), money(c.price()),
                    money(c.targetPrice()), c.currency(), c.lastUpdated().toString());
        }
    }

    public record CompanyDetail(String ticker, String name, Sector sector, Rating rating, String price,
            String targetPrice, String currency, String lastUpdated, String analyst, String coverageInitiated,
            String thesis) {
        static CompanyDetail of(Company c) {
            return new CompanyDetail(c.ticker(), c.name(), c.sector(), c.rating(), money(c.price()),
                    money(c.targetPrice()), c.currency(), c.lastUpdated().toString(), c.analyst(),
                    c.coverageInitiated().toString(), c.thesis());
        }
    }

    public record Filters(Sector sector, Rating rating) {
    }

    public record CompanyList(int count, String sort, Filters filters, List<CompanySummary> items) {
    }

    /** Exactly two fraction digits, plain notation; fails loudly instead of silently rounding. */
    public static String money(BigDecimal value) {
        return value.setScale(2, RoundingMode.UNNECESSARY).toPlainString();
    }
}
