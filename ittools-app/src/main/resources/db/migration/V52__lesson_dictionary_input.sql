ALTER TABLE lesson ADD COLUMN mp_dictionary_keys_text BOOLEAN NOT NULL DEFAULT TRUE;
-- Keep the original value interpretation for classrooms created before this setting.
ALTER TABLE lesson ADD COLUMN mp_dictionary_values_text BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE lesson ALTER COLUMN mp_dictionary_values_text SET DEFAULT TRUE;
