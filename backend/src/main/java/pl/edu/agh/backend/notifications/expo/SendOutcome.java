package pl.edu.agh.backend.notifications.expo;

import java.util.Map;
import java.util.Set;

/**
 * What Expo made of one send.
 *
 * @param tickets accepted messages: Expo ticket id to device token, for the receipt check
 * @param refusedTokens tokens whose message Expo did not take at all, e.g. while it was down
 * @param goneTokens tokens Expo answered {@code DeviceNotRegistered} for: the app is gone from that device for
 *     good, so the token should be forgotten
 */
public record SendOutcome(Map<String, String> tickets, Set<String> refusedTokens, Set<String> goneTokens) {

    public SendOutcome(Map<String, String> tickets, Set<String> refusedTokens) {
        this(tickets, refusedTokens, Set.of());
    }
}
