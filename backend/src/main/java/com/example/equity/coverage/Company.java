package com.example.equity.coverage;

import java.math.BigDecimal;
import java.time.LocalDate;

public record Company(
        String ticker,
        String name,
        Sector sector,
        Rating rating,
        BigDecimal price,
        BigDecimal targetPrice,
        String currency,
        LocalDate lastUpdated,
        String analyst,
        LocalDate coverageInitiated,
        String thesis) {
}
