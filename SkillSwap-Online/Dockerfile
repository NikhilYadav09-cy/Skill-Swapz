# Railway builds just the Spring Boot service. MySQL is a separate private service.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml ./
COPY src/ ./src/
RUN mvn -B --no-transfer-progress clean package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /build/target/skillswap-2.0.0.jar /app/SkillSwap.jar
ENV SKILLSWAP_BIND=0.0.0.0 COOKIE_SECURE=true PORT=8080
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=60.0","-jar","/app/SkillSwap.jar"]
