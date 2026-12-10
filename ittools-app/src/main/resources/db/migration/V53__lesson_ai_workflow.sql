CREATE TABLE lesson_ai_options (
    lesson_id BIGINT PRIMARY KEY REFERENCES lesson(id) ON DELETE CASCADE,
    auto_review BOOLEAN NOT NULL DEFAULT false,
    question_scope VARCHAR(1500) NOT NULL DEFAULT '',
    wall_policy VARCHAR(1500) NOT NULL DEFAULT ''
);

CREATE TABLE lesson_ai_group_page (
    lesson_id BIGINT NOT NULL REFERENCES lesson(id) ON DELETE CASCADE,
    page_id BIGINT NOT NULL REFERENCES course_page(id) ON DELETE CASCADE,
    PRIMARY KEY (lesson_id, page_id)
);

ALTER TABLE submission ADD COLUMN ai_feedback_automatic BOOLEAN NOT NULL DEFAULT false;
CREATE TABLE lesson_ai_review_job (
    submission_id BIGINT PRIMARY KEY REFERENCES submission(id) ON DELETE CASCADE,
    revision VARCHAR(32) NOT NULL,
    state VARCHAR(12) NOT NULL DEFAULT 'PENDING',
    attempts INT NOT NULL DEFAULT 0,
    next_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_ai_review_job_due ON lesson_ai_review_job(next_at) WHERE state IN ('PENDING', 'RUNNING');

ALTER TABLE survey_answer ADD COLUMN wall_ai_state VARCHAR(12), ADD COLUMN wall_ai_at TIMESTAMPTZ;
CREATE INDEX ix_wall_ai_due ON survey_answer(wall_ai_at) WHERE wall_ai_state IN ('PENDING', 'RUNNING');

CREATE TABLE lesson_ai_question_rate (
    lesson_id BIGINT NOT NULL REFERENCES lesson(id) ON DELETE CASCADE,
    student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    asked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (lesson_id, student_id)
);
