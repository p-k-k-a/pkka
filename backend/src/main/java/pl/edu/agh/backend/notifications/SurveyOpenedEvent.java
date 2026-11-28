package pl.edu.agh.backend.notifications;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** A survey after an event has opened and its participants were pushed; the mail follows on commit. */
public record SurveyOpenedEvent(UUID surveyId, UUID eventId, Instant surveyEndsAt, List<UUID> userIds) {}
