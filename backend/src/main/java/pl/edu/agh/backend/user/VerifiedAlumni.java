package pl.edu.agh.backend.user;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Who counts as a verified alumn when the app reaches out to them or decides who keeps a seat: anyone with an
 * approved application. Verifying through Discord approves one too, so this covers everyone the app
 * verified; a role given by hand in Keycloak alone does not count here, while it still opens alumni-only content
 * through the token.
 */
@Component
@RequiredArgsConstructor
public class VerifiedAlumni {

    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<User> users() {
        return userRepository.findApprovedAlumni();
    }

    @Transactional(readOnly = true)
    public Set<UUID> userIds() {
        return users().stream().map(User::getId).collect(Collectors.toUnmodifiableSet());
    }
}
