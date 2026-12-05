package pl.edu.agh.backend.user;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.infrastructure.keycloak.IdentityProviderUnavailableException;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakRoleService;

/**
 * Who counts as a verified alumn when the app reaches out to them: the same people who may see alumni-only
 * content. That is anyone with an approved application (what {@code ApprovedAlumnRoleFilter} grants the role
 * for) and anyone holding the {@code verified-alumn} realm role in Keycloak, e.g. one given by hand.
 *
 * <p>When Keycloak cannot be asked, {@link #users()} falls back to the approved applications alone: they cover
 * everyone the app itself verified, and a missed notification is the worst that can happen.
 * {@link #userIdsOrFail()} does not, for decisions that take something away from whoever is left out.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class VerifiedAlumni {

    private final UserRepository userRepository;
    private final KeycloakRoleService keycloakRoleService;

    @Value("${keycloak.verified-alumn-role:verified-alumn}")
    private String verifiedAlumnRole;

    @Transactional(readOnly = true)
    public List<User> users() {
        Set<String> withRole;
        try {
            withRole = keycloakRoleService.findUserIdsWithRealmRole(verifiedAlumnRole);
        } catch (RuntimeException ex) {
            log.warn(
                    "Could not list the holders of role {} in Keycloak, counting approved applications only: {}",
                    verifiedAlumnRole,
                    ex.getMessage());
            withRole = Set.of();
        }
        return union(withRole);
    }

    @Transactional(readOnly = true)
    public Set<UUID> userIds() {
        return ids(users());
    }

    /**
     * Like {@link #userIds()}, but refuses to answer without Keycloak.
     *
     * @throws IdentityProviderUnavailableException when the role holders cannot be listed
     */
    @Transactional(readOnly = true)
    public Set<UUID> userIdsOrFail() {
        try {
            return ids(union(keycloakRoleService.findUserIdsWithRealmRole(verifiedAlumnRole)));
        } catch (RuntimeException ex) {
            throw new IdentityProviderUnavailableException(
                    "Could not list the holders of role " + verifiedAlumnRole, ex);
        }
    }

    private List<User> union(Set<String> keycloakIdsWithRole) {
        Map<UUID, User> alumni = new LinkedHashMap<>();
        userRepository.findApprovedAlumni().forEach(user -> alumni.put(user.getId(), user));
        if (!keycloakIdsWithRole.isEmpty()) {
            userRepository
                    .findByKeycloakIdIn(keycloakIdsWithRole)
                    .forEach(user -> alumni.putIfAbsent(user.getId(), user));
        }
        return List.copyOf(alumni.values());
    }

    private static Set<UUID> ids(Collection<User> users) {
        return users.stream().map(User::getId).collect(Collectors.toUnmodifiableSet());
    }
}
