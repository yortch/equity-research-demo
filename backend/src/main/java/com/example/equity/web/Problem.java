package com.example.equity.web;

import java.util.List;
import java.util.Locale;

import com.example.equity.web.ApiException.FieldError;

/** RFC 9457 problem document with the contract's stable {@code code} extension. */
public record Problem(String type, String title, int status, String detail, String code, List<FieldError> errors) {

    private static final String TYPE_BASE = "https://equity-research-demo.example/problems/";

    public static Problem of(int status, String code, String title, String detail, List<FieldError> errors) {
        return new Problem(TYPE_BASE + code.toLowerCase(Locale.ROOT).replace('_', '-'), title, status, detail, code, errors);
    }
}
