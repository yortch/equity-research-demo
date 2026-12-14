package com.example.equity.ops;

import java.sql.Connection;

import javax.sql.DataSource;

import com.example.equity.config.ErdProperties;
import com.example.equity.coverage.CompanyRepository;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class OpsController {

    public record EnvironmentInfo(String environment, String databaseEngine, String datasetId, boolean synthetic,
            int companyCount) {
    }

    public record Health(String status, String database) {
    }

    private final ErdProperties props;
    private final CompanyRepository repository;
    private final DataSource dataSource;

    public OpsController(ErdProperties props, CompanyRepository repository, DataSource dataSource) {
        this.props = props;
        this.repository = repository;
        this.dataSource = dataSource;
    }

    /** Values come from the guarded configuration, which startup verified against the live database. */
    @GetMapping("/environment")
    public EnvironmentInfo environment() {
        return new EnvironmentInfo(props.environment(), props.expectedDatabase().name(), props.datasetId(), true,
                repository.count());
    }

    @GetMapping("/health")
    public ResponseEntity<Health> health() {
        try (Connection c = dataSource.getConnection()) {
            if (c.isValid(2)) {
                return ResponseEntity.ok(new Health("UP", "UP"));
            }
        } catch (Exception ignored) {
            // reported as DOWN below
        }
        return ResponseEntity.status(503).body(new Health("DOWN", "DOWN"));
    }
}
