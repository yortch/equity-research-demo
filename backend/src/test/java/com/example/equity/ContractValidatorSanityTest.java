package com.example.equity;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;

import com.atlassian.oai.validator.OpenApiInteractionValidator;
import com.atlassian.oai.validator.model.Request;
import com.atlassian.oai.validator.model.SimpleResponse;

import org.junit.jupiter.api.Test;

/** Proves the contract checks used by the API scenarios are not vacuous. */
class ContractValidatorSanityTest {

    final OpenApiInteractionValidator validator = OpenApiInteractionValidator.createForSpecificationUrl(
            Path.of(System.getProperty("erd.contract.path", "../api/openapi.yaml")).toUri().toString()).build();

    boolean violates(String path, int status, String contentType, String body) {
        return validator.validateResponse(path, Request.Method.GET,
                SimpleResponse.Builder.status(status).withContentType(contentType).withBody(body).build()).hasErrors();
    }

    @Test
    void rejectsFloatMoneyAndMissingProblemCode() {
        String good = """
                {"ticker":"AURX","name":"A","sector":"Industrials","rating":"BUY","price":"84.20","targetPrice":"101.00",
                 "currency":"USD","lastUpdated":"2026-11-28","analyst":"x","coverageInitiated":"2024-03-04","thesis":"t"}""";
        assertThat(violates("/api/v1/companies/AURX", 200, "application/json", good)).isFalse();
        assertThat(violates("/api/v1/companies/AURX", 200, "application/json", good.replace("\"84.20\"", "84.2"))).isTrue();
        assertThat(violates("/api/v1/companies/AURX", 200, "application/json", good.replace("\"84.20\"", "\"84.2\""))).isTrue();
        assertThat(violates("/api/v1/companies/AURX", 404, "application/problem+json",
                "{\"type\":\"https://x\",\"title\":\"t\",\"status\":404,\"detail\":\"d\",\"errors\":[]}")).isTrue();
    }
}
