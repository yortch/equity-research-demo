package com.example.equity.config;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Identity of the environment this process is allowed to talk to. Every value must be set by the
 * active profile; nothing falls back to another environment.
 */
@ConfigurationProperties("erd")
public record ErdProperties(
        String environment,
        DatabaseEngine expectedDatabase,
        String datasetId,
        String expectedDatabaseName,
        List<String> allowedJdbcHosts) {

    public enum DatabaseEngine { H2, PostgreSQL }

    public ErdProperties {
        allowedJdbcHosts = allowedJdbcHosts == null ? List.of() : List.copyOf(allowedJdbcHosts);
    }
}
