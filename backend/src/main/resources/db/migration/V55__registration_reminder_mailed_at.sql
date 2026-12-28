-- The reminder mail goes out once and on time, whether or not the push got through: push and mail are tracked
-- apart. Rows already reminded were mailed together with the push, so they count as mailed.
ALTER TABLE event_registrations
    ADD COLUMN reminder_mailed_at TIMESTAMP WITH TIME ZONE;

UPDATE event_registrations
SET reminder_mailed_at = reminder_sent_at
WHERE reminder_sent_at IS NOT NULL;
