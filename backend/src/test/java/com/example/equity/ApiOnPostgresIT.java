package com.example.equity;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.util.List;

import com.example.equity.config.ErdProperties;
import com.example.equity.config.ErdProperties.DatabaseEngine;
import com.example.equity.db.TargetDatabaseGuard;
import com.example.equity.db.UnapprovedDatabaseException;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.ActiveProfiles;

/**
 * TEST dataset on a real, isolated PostgreSQL database (run with {@code mvn verify -Ppostgres}). Missing
 * connection settings fail the build: this class never skips and never falls back to H2.
 */
@ActiveProfiles("test")
class ApiOnPostgresIT extends ApiScenarios {

    // Set before the Spring context starts so StartupPreflight sees them; the enforcer already approved the URL.
    static {
        System.setProperty("ERD_DB_URL", required("ERD_TEST_DB_URL"));
        System.setProperty("ERD_DB_USER", required("ERD_TEST_DB_USER"));
        System.setProperty("ERD_DB_PASSWORD", required("ERD_TEST_DB_PASSWORD"));
    }

    private static String required(String name) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException(name + " must be set for PostgreSQL verification");
        }
        return value;
    }

    @Override
    protected String expectedEngine() {
        return "PostgreSQL";
    }

    @Override
    protected String expectedEnvironment() {
        return "test";
    }

    @Test
    void guardRejectsThisDatabaseForTheDevProfile() throws Exception {
        ErdProperties dev = new ErdProperties("dev", DatabaseEngine.PostgreSQL, "synthetic-dev-v1", "equity_dev",
                List.of("localhost", "127.0.0.1"));
        try (Connection c = dataSource.getConnection()) {
            assertThatThrownBy(() -> TargetDatabaseGuard.checkTarget(c, dev))
                    .isInstanceOf(UnapprovedDatabaseException.class);
        }
    }
}
