ALTER TABLE submission ADD COLUMN ai_feedback TEXT, ADD COLUMN ai_feedback_revision VARCHAR(32);
ALTER TABLE py_submission ADD COLUMN ai_feedback TEXT, ADD COLUMN ai_feedback_revision VARCHAR(32);
