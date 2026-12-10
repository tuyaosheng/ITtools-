CREATE TABLE lesson_participation (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lesson_id BIGINT NOT NULL REFERENCES lesson(id) ON DELETE CASCADE,
    student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind VARCHAR(16) NOT NULL CHECK (kind IN ('VOLUNTEER_ANSWER', 'PEER_HELP')),
    request_id UUID NOT NULL UNIQUE,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    undone_at TIMESTAMPTZ
);

CREATE INDEX ix_lesson_participation_totals ON lesson_participation(lesson_id, student_id)
    WHERE undone_at IS NULL;
CREATE INDEX ix_lesson_participation_student ON lesson_participation(student_id);

CREATE VIEW lesson_participation_totals AS
SELECT lesson_id, student_id,
    COUNT(*) FILTER (WHERE kind = 'VOLUNTEER_ANSWER') AS answer_count,
    COUNT(*) FILTER (WHERE kind = 'PEER_HELP') AS help_count,
    MAX(id) FILTER (WHERE kind = 'VOLUNTEER_ANSWER') AS last_answer_id,
    MAX(id) FILTER (WHERE kind = 'PEER_HELP') AS last_help_id
FROM lesson_participation
WHERE undone_at IS NULL
GROUP BY lesson_id, student_id;
