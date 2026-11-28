-- A survey can follow an event: it opens for the event's participants once the event has ended.
-- One per event. Numbered after main's latest migration so the two lines don't collide.
ALTER TABLE surveys
    ADD COLUMN event_id UUID,
    ADD CONSTRAINT fk_surveys_event FOREIGN KEY (event_id) REFERENCES events (id) ON DELETE CASCADE,
    ADD CONSTRAINT uq_surveys_event UNIQUE (event_id),
    DROP CONSTRAINT chk_surveys_audience,
    ADD CONSTRAINT chk_surveys_audience CHECK (audience IN ('ALL_USERS', 'VERIFIED_ALUMNI', 'EVENT_PARTICIPANTS')),
    ADD CONSTRAINT chk_surveys_event_audience CHECK ((audience = 'EVENT_PARTICIPANTS') = (event_id IS NOT NULL));
