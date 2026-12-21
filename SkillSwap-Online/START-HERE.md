# SkillSwap • Student exchange

[Open the live app](https://skillswap-production-069bbfc3.up.railway.app/)

You can send this link to classmates. They can use a phone or computer on any internet connection. Your Mac can stay off.

## Try it on two devices

1. Open the link and select **Create account**. For this demonstration, use test information and a unique password of at least 12 characters.
2. Sign in and save a skill using its bookmark button.
3. On another device, open the same link, sign in to that account and check Saved. Reload an already open page to see changes.
4. Sign out using the initials in the upper right. Signing out on one device leaves the other device signed in.

Each student can register a separate account. The hosted database started empty. It is separate from the local MySQL database and the older browser preview. The sample teaching profiles, bookings and messages are for demonstration. There is no email verification or password recovery yet.

## How the app is hosted

The [Railway project](https://railway.com/project/d4512648-a744-436a-96b4-c6fae37137f4) has a Spring Boot web service called skillswap and a MySQL 8.4 service with a persistent volume. Only the Java app has a public domain. The web service uses environment references to a dedicated MySQL user. No account credentials or database contents are included in this ZIP.

The project was deployed on Railway's trial. Monitor the [Railway dashboard](https://railway.com/dashboard) for remaining credit. Services stop when the trial runs out. Review [the current plan terms](https://docs.railway.com/pricing/free-plan) before a presentation.

## Update this deployment

Make changes in src. The HTML, CSS and JavaScript are under src/main/resources/static. Java controllers and services are under src/main/java/in/skillswap. The Dockerfile builds from these sources. The packaged JAR is for local use.

After testing changes with Java 21 and Maven, use the [Railway CLI](https://docs.railway.com/cli) with the account that owns this project. Run these commands in this directory when you want to publish a new version. The project, service and environment IDs select the existing web service.

```sh
mvn test
railway login
railway up --project d4512648-a744-436a-96b4-c6fae37137f4 --environment 55193036-c5a5-43c3-8279-2a73e8faae64 --service 55bc2355-7e27-4f5e-bf25-d4a945c07c49 -m "Update SkillSwap"
```

Wait for a successful deployment in the Railway dashboard. Reopen the live link and check sign-in. A restart clears in-memory sessions, so students may need to sign in again. The private MySQL volume stores their records independently of the application container. Avoid sending the .env file, CLI credentials or database passwords to anyone.

The original upload used railway.json for the homepage health check, one replica and up to three retries on failure. This package uses Dockerfile autodetection for future builds. Configure the health check path as / and the timeout as 240 seconds in Railway's service settings on future deployments. Keep the service on port 8080 and Secure cookies enabled.

See [README.md](README.md) for the local Java walkthrough. [ONLINE.md](ONLINE.md) describes optional ways to share a separate local copy or set up a separate hosted project. Neither is needed to use the live link.
