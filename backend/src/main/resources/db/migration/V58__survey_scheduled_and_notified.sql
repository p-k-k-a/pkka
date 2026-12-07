-- A survey after an event waits as SCHEDULED until the event ends, then it turns ACTIVE.
ALTER TABLE surveys
    DROP CONSTRAINT chk_surveys_status,
    ADD CONSTRAINT chk_surveys_status CHECK (status IN ('DRAFT', 'SCHEDULED', 'ACTIVE', 'CLOSED'));

-- When the survey's audience was told it opened, so they are told once.
ALTER TABLE surveys ADD COLUMN notified_at TIMESTAMPTZ;

-- Surveys opened before this column existed were never announced through it; mark them so reopening one does not notify.
UPDATE surveys SET notified_at = now() WHERE status IN ('ACTIVE', 'CLOSED');
