-- Saving a survey publishes it, as with posts and events. A draft was never shown to anyone, so it
-- has no answers to keep.
DELETE FROM surveys WHERE status = 'DRAFT';

ALTER TABLE surveys
    ALTER COLUMN status DROP DEFAULT,
    DROP CONSTRAINT chk_surveys_status,
    ADD CONSTRAINT chk_surveys_status CHECK (status IN ('ACTIVE', 'CLOSED'));

-- Every question so far had to be answered.
ALTER TABLE survey_questions ADD COLUMN required BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE survey_questions ALTER COLUMN required DROP DEFAULT;
