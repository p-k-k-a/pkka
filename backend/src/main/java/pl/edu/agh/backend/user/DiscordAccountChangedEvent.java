package pl.edu.agh.backend.user;

import java.util.UUID;

/**
 * The user's linked Discord account changed: linked, unlinked or swapped for another one. Delivered
 * after the change commits.
 *
 * @param previousDiscordId the account linked before, whose backend-managed roles must go; null when
 *     there was none
 */
public record DiscordAccountChangedEvent(UUID userId, String previousDiscordId) {}
