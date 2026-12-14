# syntax=docker/dockerfile:1
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN ./mvnw -B -q dependency:go-offline
COPY src src
# The contract is outside the backend module; tests run in CI/scripts, not in the image build.
RUN ./mvnw -B -q package -DskipTests

FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 app
USER 10001
COPY --from=build /src/target/equity-research-backend-*.jar /app/app.jar
EXPOSE 8080
# No default profile is baked in for PostgreSQL: SPRING_PROFILES_ACTIVE and ERD_DB_* must be provided.
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
