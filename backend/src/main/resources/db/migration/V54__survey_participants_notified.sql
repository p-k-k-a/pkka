-- When the participants of the survey's event were told it opened, so they are told once.
ALTER TABLE surveys ADD COLUMN participants_notified_at TIMESTAMPTZ;
