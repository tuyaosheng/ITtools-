-- 课程包可使用有意义的题目标识；保留已有答案和主键。
ALTER TABLE survey_answer ALTER COLUMN item_id TYPE VARCHAR(128);
