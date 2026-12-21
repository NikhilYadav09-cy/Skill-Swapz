-- One student per email. All personal rows are owned by that student's immutable ID.
CREATE TABLE IF NOT EXISTS students (
    id CHAR(36) PRIMARY KEY,
    email VARCHAR(254) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    display_name VARCHAR(42) NOT NULL,
    credits INT NOT NULL DEFAULT 20 CHECK (credits >= 0),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS student_skills (
    position_no BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id CHAR(36) NOT NULL,
    kind VARCHAR(5) NOT NULL CHECK (kind IN ('teach','learn')),
    skill VARCHAR(32) NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS student_bookings (
    student_id CHAR(36) NOT NULL,
    start_ms BIGINT NOT NULL,
    listing_id INT NOT NULL,
    paid BOOLEAN NOT NULL,
    PRIMARY KEY (student_id, start_ms),
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS credit_history (
    entry_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id CHAR(36) NOT NULL,
    description VARCHAR(150) NOT NULL,
    delta INT NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS student_favourites (
    saved_order BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id CHAR(36) NOT NULL,
    listing_id INT NOT NULL,
    UNIQUE (student_id, listing_id),
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS student_messages (
    message_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    student_id CHAR(36) NOT NULL,
    listing_id INT NOT NULL,
    sent_ms BIGINT NOT NULL,
    body VARCHAR(1200) NOT NULL,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);
