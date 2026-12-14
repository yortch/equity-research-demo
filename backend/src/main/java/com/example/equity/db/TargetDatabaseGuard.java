package com.example.equity.db;

import java.net.URI;
import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;

import javax.sql.DataSource;

import com.example.equity.config.ErdProperties;
import com.example.equity.config.ErdProperties.DatabaseEngine;

import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.flyway.autoconfigure.FlywayMigrationStrategy;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

/**
 * Runs before Flyway touches the database. It only migrates/seeds a target that is provably the one
 * the active profile was approved for; otherwise startup fails. There is no fallback to H2 and Flyway
 * {@code clean} is disabled, so no destructive operation can reach an unapproved database.
 */
@Component
public class TargetDatabaseGuard implements FlywayMigrationStrategy {

    static final Set<String> ENVIRONMENT_PROFILES = Set.of("local", "dev", "test", "verify-h2");
    private static final Logger log = LoggerFactory.getLogger(TargetDatabaseGuard.class);

    private final ErdProperties props;
    private final Environment environment;

    public TargetDatabaseGuard(ErdProperties props, Environment environment) {
        this.props = props;
        this.environment = environment;
    }

    @Override
    public void migrate(Flyway flyway) {
        String[] active = environment.getActiveProfiles();
        checkSingleEnvironmentProfile(
                Arrays.asList(active.length > 0 ? active : environment.getDefaultProfiles()), props);
        DataSource dataSource = flyway.getConfiguration().getDataSource();
        try (Connection connection = dataSource.getConnection()) {
            checkTarget(connection, props);
        } catch (SQLException e) {
            throw new UnapprovedDatabaseException("cannot inspect target: " + e.getMessage());
        }
        flyway.migrate();
        try (Connection connection = dataSource.getConnection()) {
            String dataset = readDatasetId(connection)
                    .orElseThrow(() -> new UnapprovedDatabaseException("fixture did not record a dataset id"));
            if (!dataset.equals(props.datasetId())) {
                throw new UnapprovedDatabaseException("dataset after migration is " + dataset
                        + ", expected " + props.datasetId());
            }
        } catch (SQLException e) {
            throw new UnapprovedDatabaseException("cannot verify dataset: " + e.getMessage());
        }
        log.info("Database approved: environment={} engine={} dataset={}",
                props.environment(), props.expectedDatabase(), props.datasetId());
    }

    public static void checkSingleEnvironmentProfile(List<String> activeProfiles, ErdProperties props) {
        List<String> envProfiles = activeProfiles.stream().filter(ENVIRONMENT_PROFILES::contains).toList();
        if (envProfiles.size() != 1) {
            throw new UnapprovedDatabaseException("exactly one of " + ENVIRONMENT_PROFILES
                    + " must be active, found " + envProfiles);
        }
        if (props.environment() == null || props.expectedDatabase() == null || props.datasetId() == null) {
            throw new UnapprovedDatabaseException("erd.environment, erd.expected-database and erd.dataset-id are required");
        }
        if (!envProfiles.getFirst().equals(props.environment())) {
            throw new UnapprovedDatabaseException("profile " + envProfiles.getFirst()
                    + " does not match erd.environment=" + props.environment());
        }
    }

    public static void checkTarget(Connection connection, ErdProperties props) throws SQLException {
        DatabaseMetaData meta = connection.getMetaData();
        String product = meta.getDatabaseProductName();
        String url = meta.getURL();
        DatabaseEngine engine = switch (product) {
            case "H2" -> DatabaseEngine.H2;
            case "PostgreSQL" -> DatabaseEngine.PostgreSQL;
            default -> throw new UnapprovedDatabaseException("unsupported database product " + product);
        };
        if (engine != props.expectedDatabase()) {
            throw new UnapprovedDatabaseException("profile expects " + props.expectedDatabase()
                    + " but the connection is " + engine);
        }
        if (engine == DatabaseEngine.H2) {
            if (!url.startsWith("jdbc:h2:mem:")) {
                throw new UnapprovedDatabaseException("only in-memory H2 is approved, got " + url);
            }
        } else {
            checkPostgresUrl(url, props);
            String currentDb = queryString(connection, "SELECT current_database()");
            if (!currentDb.equals(props.expectedDatabaseName())) {
                throw new UnapprovedDatabaseException("connected to database " + currentDb
                        + ", expected " + props.expectedDatabaseName());
            }
        }
        boolean managed = tableExists(connection, "flyway_schema_history");
        if (!managed && hasUserTables(connection)) {
            throw new UnapprovedDatabaseException("target is not empty and is not managed by this application");
        }
        Optional<String> dataset = readDatasetId(connection);
        if (dataset.isPresent() && !dataset.get().equals(props.datasetId())) {
            throw new UnapprovedDatabaseException("target holds dataset " + dataset.get()
                    + " but this profile requires " + props.datasetId());
        }
    }

    public static void checkPostgresUrl(String jdbcUrl, ErdProperties props) {
        if (!jdbcUrl.startsWith("jdbc:postgresql://")) {
            throw new UnapprovedDatabaseException("unexpected PostgreSQL URL form");
        }
        URI uri = URI.create(jdbcUrl.substring("jdbc:".length()));
        String host = Optional.ofNullable(uri.getHost()).orElse("").toLowerCase(Locale.ROOT);
        if (!props.allowedJdbcHosts().contains(host)) {
            throw new UnapprovedDatabaseException("host '" + host + "' is not in erd.allowed-jdbc-hosts "
                    + props.allowedJdbcHosts());
        }
        String path = Optional.ofNullable(uri.getPath()).orElse("");
        if (!path.equals("/" + props.expectedDatabaseName())) {
            throw new UnapprovedDatabaseException("database path '" + path + "' is not /" + props.expectedDatabaseName());
        }
    }

    private static boolean tableExists(Connection connection, String table) throws SQLException {
        String schema = connection.getSchema();
        try (ResultSet rs = connection.getMetaData().getTables(null, schema, null, new String[] {"TABLE"})) {
            while (rs.next()) {
                if (rs.getString("TABLE_NAME").equalsIgnoreCase(table)) {
                    return true;
                }
            }
        }
        return false;
    }

    private static boolean hasUserTables(Connection connection) throws SQLException {
        try (ResultSet rs = connection.getMetaData().getTables(null, connection.getSchema(), null, new String[] {"TABLE"})) {
            return rs.next();
        }
    }

    static Optional<String> readDatasetId(Connection connection) throws SQLException {
        if (!tableExists(connection, "dataset_info")) {
            return Optional.empty();
        }
        try (Statement st = connection.createStatement();
             ResultSet rs = st.executeQuery("SELECT dataset_id FROM dataset_info WHERE id = 1")) {
            return rs.next() ? Optional.of(rs.getString(1)) : Optional.empty();
        }
    }

    private static String queryString(Connection connection, String sql) throws SQLException {
        try (Statement st = connection.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            rs.next();
            return rs.getString(1);
        }
    }
}
