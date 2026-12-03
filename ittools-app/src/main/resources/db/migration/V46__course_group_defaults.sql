ALTER TABLE course
    ADD COLUMN default_group_count INT NOT NULL DEFAULT 0 CHECK (default_group_count BETWEEN 0 AND 30),
    ADD COLUMN default_group_max_size INT NOT NULL DEFAULT 0 CHECK (default_group_max_size BETWEEN 0 AND 100),
    ADD COLUMN default_group_join_open BOOLEAN NOT NULL DEFAULT FALSE,
    ADD CONSTRAINT course_default_group_join_check CHECK (NOT default_group_join_open OR default_group_count > 0);
