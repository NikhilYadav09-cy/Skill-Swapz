# Open SkillSwap from another device

Choose one of these ways to share the Java app. Both keep the MySQL server off the public web. Use demo information and unique passwords for this student project. Anyone with the public link can register. The project does not yet verify email ownership or support account recovery.

## Share the running Mac app for a demo

1. Open Docker Desktop on the Mac. If you used the previous SkillSwap-Accounts download, copy only `share-online.sh` into that original folder. Keep its hidden `.env` file where it is.
2. In Terminal, type `cd ` with a space, drag the project folder from Finder to Terminal, and press Return.
3. Run `bash share-online.sh`. The initial run downloads Docker images. The launcher starts the existing app and checks its public HTTPS address and session cookie.
4. Share the HTTPS link printed below **Your public SkillSwap link**. Try it on your phone using mobile data. Create a test account there, save a skill, then sign in to that same account on a laptop and check Saved.
5. Keep the Mac awake, Docker running and Terminal open. Press Control+C to close the link. If the Terminal was closed unexpectedly, use `bash share-online.sh --stop`. To stop the local app too, use `docker compose down`. Keep the database volume.

Each run gives you a new URL. The local MySQL data stays on this Mac. A second device must use the HTTPS address. Its own localhost address leads back to that second device.

The launcher uses a [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) and an Nginx gateway for HTTPS-only access, secure session cookies and limits on repeated sign-in and registration requests. Cloudflare handles the public HTTPS connection. No port forwarding is needed. A tunnel is temporary and intended for testing. If the check fails, confirm Docker Desktop is running and try a connection that allows Cloudflare Tunnel traffic.

## Use a hosted Java service with a stable URL

The included Dockerfile builds the Spring Boot application from source. It reads PORT from the host, listens on the container network and sets secure session cookies. The provided Railway configuration checks the homepage and uses one instance because Spring sessions live in memory. A restart signs people out but leaves their records in MySQL.

For a fresh [Railway deployment](https://railway.com/guides/spring-boot), check your plan and usage costs before provisioning. Create a project, add a private MySQL service called MySQL and an empty application service called skillswap. Keep any database public TCP proxy disabled. On the app service, use these [reference variables](https://docs.railway.com/variables). The names are case-sensitive.

```text
DB_URL=jdbc:mysql://${{MySQL.MYSQLHOST}}:${{MySQL.MYSQLPORT}}/${{MySQL.MYSQLDATABASE}}?sslMode=REQUIRED&connectionTimeZone=UTC
DB_USER=${{MySQL.MYSQLUSER}}
DB_PASSWORD=${{MySQL.MYSQLPASSWORD}}
```

Use the [Railway CLI](https://docs.railway.com/cli) in this folder and select that project and environment when prompted.

```sh
railway login
railway link
railway up --service skillswap
```

Once the deployment is healthy, open the skillswap service's Networking settings and choose Generate Domain if there is no domain yet. Share only the HTTPS web address. Create a new demonstration account. A fresh hosted database will not contain accounts from a Mac. Never upload a local .env file or forward the database port.

Use a dedicated least-privilege database account, rate limiting at your public edge, email verification, backups and a privacy review before a real campus rollout. The teaching profiles and session bookings are still examples.
