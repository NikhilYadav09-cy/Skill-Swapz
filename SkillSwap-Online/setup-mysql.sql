-- Optional alternative for an existing local MySQL 8.4 instance.
-- Run once as a MySQL administrator, using a new database and DB user.
-- Save the generated password printed by CREATE USER for your local DB_PASSWORD.
CREATE DATABASE skillswap CHARACTER SET utf8mb4 COLLATE utf8mb4_bin;
CREATE USER 'skillswap'@'127.0.0.1' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, INDEX, REFERENCES ON skillswap.* TO 'skillswap'@'127.0.0.1';
