-- 成绩开网支持不选测验（单独按作品或任务单达标开网），并取消按配对各组开网
ALTER TABLE lesson_net_gate ALTER COLUMN test_id DROP NOT NULL;
ALTER TABLE lesson_net_gate ALTER COLUMN pass_score SET DEFAULT 0;
UPDATE lesson_net_gate SET require_pair = FALSE WHERE require_pair = TRUE;
