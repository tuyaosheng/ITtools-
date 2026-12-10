CREATE TABLE survey_wall_like (
    wall_id BIGINT NOT NULL REFERENCES survey_answer(wall_id) ON DELETE CASCADE,
    student_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (wall_id, student_id)
);
