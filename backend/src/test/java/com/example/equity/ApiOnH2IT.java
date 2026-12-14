package com.example.equity;

import org.springframework.test.context.ActiveProfiles;

/** TEST dataset on in-memory H2 (MODE=PostgreSQL). Fast, but not proof of PostgreSQL behaviour. */
@ActiveProfiles("verify-h2")
class ApiOnH2IT extends ApiScenarios {

    @Override
    protected String expectedEngine() {
        return "H2";
    }

    @Override
    protected String expectedEnvironment() {
        return "verify-h2";
    }
}
