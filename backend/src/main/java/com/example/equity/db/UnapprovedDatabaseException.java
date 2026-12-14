package com.example.equity.db;

/** Thrown before any migration runs when the configured database is not an approved target. */
public class UnapprovedDatabaseException extends IllegalStateException {
    public UnapprovedDatabaseException(String message) {
        super("Refusing to use database: " + message);
    }
}
