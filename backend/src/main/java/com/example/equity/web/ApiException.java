package com.example.equity.web;

import java.util.List;

import org.springframework.http.HttpStatus;

public class ApiException extends RuntimeException {

    public record FieldError(String parameter, String message) {
    }

    private final HttpStatus status;
    private final String code;
    private final String title;
    private final List<FieldError> errors;

    private ApiException(HttpStatus status, String code, String title, String detail, List<FieldError> errors) {
        super(detail);
        this.status = status;
        this.code = code;
        this.title = title;
        this.errors = List.copyOf(errors);
    }

    public static ApiException invalid(List<FieldError> errors) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PARAMETER", "Invalid request parameter",
                "One or more request parameters are invalid.", errors);
    }

    public static ApiException companyNotFound(String ticker, String datasetId) {
        return new ApiException(HttpStatus.NOT_FOUND, "COMPANY_NOT_FOUND", "Company not found",
                "No company with ticker '" + ticker + "' exists in dataset " + datasetId + ".", List.of());
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }

    public String title() {
        return title;
    }

    public List<FieldError> errors() {
        return errors;
    }
}
