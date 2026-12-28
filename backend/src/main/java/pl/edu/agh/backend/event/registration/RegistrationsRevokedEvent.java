package pl.edu.agh.backend.event.registration;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Sign-ups cancelled because the event's audience was narrowed and these users may no longer see it. The
 * registrations are gone by the time this is handled, so the event's details and the users travel with it.
 */
public record RegistrationsRevokedEvent(UUID eventId, String title, Instant startsAt, List<UUID> userIds) {

    public RegistrationsRevokedEvent {
        userIds = List.copyOf(userIds);
    }
}
