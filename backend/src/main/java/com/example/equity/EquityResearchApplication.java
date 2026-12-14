package com.example.equity;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class EquityResearchApplication {
    public static void main(String[] args) {
        SpringApplication.run(EquityResearchApplication.class, args);
    }
}
