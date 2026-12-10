CREATE TABLE teacher_ai_settings (
    teacher_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    use_personal BOOLEAN NOT NULL DEFAULT FALSE,
    base_url VARCHAR(512),
    model VARCHAR(200),
    encrypted_key TEXT
);

CREATE TABLE lesson_ai_report (
    lesson_id BIGINT PRIMARY KEY REFERENCES lesson(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
