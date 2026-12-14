package com.example.equity.db;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.Statement;
import java.util.List;
import java.util.UUID;

import com.example.equity.config.ErdProperties;
import com.example.equity.config.ErdProperties.DatabaseEngine;

import org.junit.jupiter.api.Test;

class TargetDatabaseGuardTest {

    static final ErdProperties LOCAL = new ErdProperties("local", DatabaseEngine.H2, "synthetic-local-v1", null, List.of());
    static final ErdProperties TEST = new ErdProperties("test", DatabaseEngine.PostgreSQL, "synthetic-test-v1",
            "equity_test", List.of("localhost", "postgres-test"));

    static Connection freshH2() throws Exception {
        return DriverManager.getConnection("jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE");
    }

    @Test
    void requiresExactlyOneMatchingEnvironmentProfile() {
        assertThatThrownBy(() -> TargetDatabaseGuard.checkSingleEnvironmentProfile(List.of(), LOCAL))
                .isInstanceOf(UnapprovedDatabaseException.class);
        assertThatThrownBy(() -> TargetDatabaseGuard.checkSingleEnvironmentProfile(List.of("local", "dev"), LOCAL))
                .isInstanceOf(UnapprovedDatabaseException.class);
        assertThatThrownBy(() -> TargetDatabaseGuard.checkSingleEnvironmentProfile(List.of("dev"), LOCAL))
                .isInstanceOf(UnapprovedDatabaseException.class);
        assertThatCode(() -> TargetDatabaseGuard.checkSingleEnvironmentProfile(List.of("local", "debug"), LOCAL))
                .doesNotThrowAnyException();
    }

    @Test
    void postgresTargetMustBeAllowlistedHostAndDatabase() {
        assertThatCode(() -> TargetDatabaseGuard.checkPostgresUrl("jdbc:postgresql://localhost:5434/equity_test", TEST))
                .doesNotThrowAnyException();
        assertThatThrownBy(() -> TargetDatabaseGuard.checkPostgresUrl("jdbc:postgresql://prod-db.internal:5432/equity_test", TEST))
                .hasMessageContaining("not in erd.allowed-jdbc-hosts");
        assertThatThrownBy(() -> TargetDatabaseGuard.checkPostgresUrl("jdbc:postgresql://localhost:5432/equity_prod", TEST))
                .hasMessageContaining("database path");
    }

    @Test
    void emptyInMemoryH2IsApproved() throws Exception {
        try (Connection c = freshH2()) {
            assertThatCode(() -> TargetDatabaseGuard.checkTarget(c, LOCAL)).doesNotThrowAnyException();
        }
    }

    @Test
    void engineMismatchIsRejectedWithoutFallback() throws Exception {
        try (Connection c = freshH2()) {
            assertThatThrownBy(() -> TargetDatabaseGuard.checkTarget(c, TEST)).hasMessageContaining("expects PostgreSQL");
        }
    }

    @Test
    void nonEmptyUnmanagedDatabaseIsRejected() throws Exception {
        try (Connection c = freshH2(); Statement st = c.createStatement()) {
            st.execute("CREATE TABLE customer_accounts (id INT)");
            assertThatThrownBy(() -> TargetDatabaseGuard.checkTarget(c, LOCAL)).hasMessageContaining("not managed");
        }
    }

    @Test
    void databaseHoldingAnotherDatasetIsRejected() throws Exception {
        try (Connection c = freshH2(); Statement st = c.createStatement()) {
            st.execute("CREATE TABLE flyway_schema_history (installed_rank INT)");
            st.execute("CREATE TABLE dataset_info (id SMALLINT PRIMARY KEY, dataset_id VARCHAR(64), description VARCHAR(255))");
            st.execute("INSERT INTO dataset_info VALUES (1, 'synthetic-dev-v1', 'x')");
            assertThatThrownBy(() -> TargetDatabaseGuard.checkTarget(c, LOCAL)).hasMessageContaining("synthetic-dev-v1");
        }
    }
}
