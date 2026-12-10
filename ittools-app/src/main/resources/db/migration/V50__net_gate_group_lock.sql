ALTER TABLE lesson_net_gate ADD COLUMN groups_locked BOOLEAN NOT NULL DEFAULT FALSE;

-- Keep the existing release behavior for lessons that already had a group-based rule.
UPDATE lesson_net_gate SET groups_locked = TRUE WHERE require_group OR require_pair;
