package com.example.equity.config;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Set;

import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;

/**
 * Fails fast, with an actionable message, before any datasource is created: exactly one environment
 * profile must be active, and PostgreSQL-backed profiles must receive explicit ERD_DB_* variables.
 * There is deliberately no fallback. TargetDatabaseGuard performs the deeper connection-level checks.
 */
public class StartupPreflight implements EnvironmentPostProcessor, Ordered {

    static final Set<String> ENVIRONMENT_PROFILES = Set.of("local", "dev", "test", "verify-h2");
    static final List<String> POSTGRES_VARIABLES = List.of("ERD_DB_URL", "ERD_DB_USER", "ERD_DB_PASSWORD");

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String[] active = environment.getActiveProfiles();
        List<String> profiles = active.length > 0 ? Arrays.asList(active) : Arrays.asList(environment.getDefaultProfiles());
        List<String> envProfiles = profiles.stream().filter(ENVIRONMENT_PROFILES::contains).toList();
        if (envProfiles.size() != 1) {
            throw new IllegalStateException("Refusing to start: exactly one of " + ENVIRONMENT_PROFILES
                    + " must be active (SPRING_PROFILES_ACTIVE), found " + envProfiles);
        }
        String profile = envProfiles.getFirst();
        if (profile.equals("dev") || profile.equals("test")) {
            List<String> missing = new ArrayList<>();
            for (String name : POSTGRES_VARIABLES) {
                String value = environment.getProperty(name);
                if (value == null || value.isBlank()) {
                    missing.add(name);
                }
            }
            if (!missing.isEmpty()) {
                throw new IllegalStateException("Refusing to start profile '" + profile + "': missing " + missing
                        + ". Point them at the isolated equity_" + profile
                        + " PostgreSQL container; there is no fallback to H2.");
            }
        }
    }

    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
