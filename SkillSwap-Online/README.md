# SkillSwap • Student accounts

**[Open the deployed SkillSwap app](https://skillswap-production-069bbfc3.up.railway.app/)** · [Start here for testing and updates](START-HERE.md)

This edition keeps the Explore screen and adds student registration, email sign-in and sign-out. Spring Security manages sessions. MySQL stores each student's private data. The 12 teaching profiles are still examples. Bookings are for practice, and messages are saved for the current student without contacting another person.

## 1. Start on your Mac with Docker Desktop

1. Extract the entire ZIP. Keep `SkillSwap.jar`, `compose.yaml` and `start.sh` in the same folder.
2. Open Docker Desktop and wait for it to be ready.
3. Open Terminal, type `cd ` with the space, drag the extracted folder into Terminal and press Return.
4. Run the following command.

```sh
bash start.sh
```

The first run downloads MySQL 8.4 and Java 21 container images. It generates two local database passwords in a private `.env` file and starts both services. Keep that file in place. You do not need Maven or a separate Java or MySQL installation with this option.

Open [SkillSwap on this computer](http://127.0.0.1:8080). If port 8080 is busy, start with `SKILLSWAP_PORT=8081 bash start.sh` and visit [port 8081](http://127.0.0.1:8081).

- Stop with `docker compose down`. Student records remain in the MySQL volume.
- Start again from the same folder with `bash start.sh`.
- Check startup issues with `docker compose ps` and `docker compose logs app`.
- Keep the generated `.env` out of version control and out of shared ZIPs. The existing volume depends on those passwords.

## 2. Start with an existing MySQL installation instead

This option uses a local MySQL 8.4 server and JDK 21. It does not use Docker.

1. Open the included `setup-mysql.sql` in MySQL Workbench while connected as a local database administrator. Run it once to create a new empty database and a dedicated app user. It prints a random password for the database user. Keep it private. If you already have a database named skillswap, choose a fresh database name in the SQL and DB_URL.
2. Open Terminal in the extracted project folder. Run this in Bash or macOS zsh. When prompted, paste the generated **database** password. You will create your own separate student password on the registration screen.

```sh
printf 'MySQL app password: '
read -rs DB_PASSWORD
echo
export DB_PASSWORD
export DB_USER=skillswap
export DB_URL='jdbc:mysql://127.0.0.1:3306/skillswap?sslMode=REQUIRED&connectionTimeZone=UTC'
java -jar SkillSwap.jar
```

3. Open [SkillSwap](http://127.0.0.1:8080). Stop with Control+C. Reuse the same database and credentials on future launches. Spring creates missing tables on startup.

## 3. Create two student accounts

- Choose **Create account** and enter a name, an email address, and a password of at least 12 characters. The maximum is 72 UTF-8 bytes. Confirm your password and sign in.
- Add Java under **I can teach** and Video Editing under **I want to learn**. Click **Save changes**. Find Video Editing and open Rahul's listing to see the match.
- Bookmark the listing. Try booking a lesson using 10 credits. Your wallet should show 10 remaining.
- Choose your initials at the top right and **Sign out**. Register another account with a different email. Its balance should be 20 and its saved list and sessions should be empty.
- Sign back into the first account to see its original 10 credits and booking. Cancel before the start time to see the refund. Use a separate browser profile or private window for simultaneous sessions.

The prior H2 demo and private hosted preview remain separate. Their test data is not imported. There are no default student passwords.

## 4. Study how authentication works

Read the sources under `src/main/java/in/skillswap` in this order.

1. **AuthController.java** accepts registration data. It checks the display name, email and password length. The session endpoint returns a token used on requests that change data.
2. **Accounts.java** normalises the email, generates an account ID and uses Spring's BCrypt encoder. A unique database constraint prevents duplicate email registrations. Account creation and the 20-credit entry share one transaction.
3. **SecurityConfig.java** tells Spring Security which files and actions are public. Spring handles the login form and checks the password using the account loaded by Accounts. On success, it changes the session ID. The browser receives an HttpOnly session cookie.
4. **StudentPrincipal.java** carries the signed-in student's internal ID. StudentStore reads that ID from Spring Security. Each query uses it to scope rows. There is no ownership field in the form for a student to edit.
5. **BookingService.java** locks only the current account before updating the wallet. Each student's timetable uses the pair of account ID and start time. A student can cancel only their own booking.
6. **auth.js** and **app.js** under `src/main/resources/static` implement the account forms, sign-out menu, account switch handling and authenticated requests. The session cookie is managed by the browser. No student password is written to browser storage by the app.

### Authentication API

| Endpoint | Request | Result |
| --- | --- | --- |
| GET /api/auth/session | No body | Sign-in state, email when signed in, CSRF header name and token |
| POST /api/auth/register | JSON with name, email, password | 201 on success, 400 for invalid fields, 409 for an email in use |
| POST /api/auth/login | Form fields email and password | 204 on success, 401 on incorrect credentials |
| GET /api/dashboard | Current session cookie | Personal dashboard, or 401 when signed out |
| POST /api/auth/logout | Current session and CSRF header | 204 and session invalidation |

The session expires after 30 minutes of inactivity. The browser requests a new token after login and logout. The form includes the token when registering, signing in, signing out or changing records. Keep the same browser session for each request. A request with a missing or expired token can return 403.

## 5. Edit and test the code

Open `pom.xml` in IntelliJ as a Maven project with JDK 21. The tests run against a disposable H2 database in MySQL mode. H2 is a test-only dependency. The runnable app uses MySQL.

```sh
mvn test
mvn package
```

Use the rebuilt JAR with your local database settings or replace the bundled JAR before restarting Docker.

```sh
docker compose down
cp target/skillswap-2.0.0.jar SkillSwap.jar
bash start.sh
```

For a code walkthrough, start with the test named `independentProfilesMessagesFavouritesAndBookings`. It gives two students different sessions and checks each student's dashboard separately.

## Scope of this learning project

The packaged setup serves the app on this computer. Student accounts are real database records, but the app does not verify ownership of email addresses, reset forgotten passwords or support real-time conversations with other students. Use only test information for public demonstrations. Before a public campus launch, plan for HTTPS with secure cookies, email verification, recovery, abuse controls, a managed database and a review of data access and retention.

### Further reading

- [Spring Security form login](https://docs.spring.io/spring-security/reference/6.5/servlet/authentication/passwords/form.html)
- [Spring Security password storage](https://docs.spring.io/spring-security/reference/6.5/features/authentication/password-storage.html)
- [Spring Security CSRF protection](https://docs.spring.io/spring-security/reference/6.5/servlet/exploits/csrf.html)

