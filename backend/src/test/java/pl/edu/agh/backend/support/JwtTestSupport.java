package pl.edu.agh.backend.support;

import java.util.UUID;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

public final class JwtTestSupport {

    private JwtTestSupport() {}

    public static RequestPostProcessor asUser(String keycloakId) {
        return SecurityMockMvcRequestPostProcessors.jwt()
                .jwt(jwt -> jwt.subject(keycloakId))
                .authorities(new SimpleGrantedAuthority("ROLE_USER"));
    }

    public static RequestPostProcessor asUser() {
        return asUser(UUID.randomUUID().toString());
    }

    public static RequestPostProcessor asVerifiedAlumn() {
        return asVerifiedAlumn(UUID.randomUUID().toString());
    }

    /** A verified alumn is still a regular user: the alumn role comes on top of the user role. */
    public static RequestPostProcessor asVerifiedAlumn(String keycloakId) {
        return SecurityMockMvcRequestPostProcessors.jwt()
                .jwt(jwt -> jwt.subject(keycloakId))
                .authorities(
                        new SimpleGrantedAuthority("ROLE_USER"), new SimpleGrantedAuthority("ROLE_VERIFIED_ALUMN"));
    }

    /** A verified alumn as Keycloak signs one in: the realm's default USER role plus VERIFIED_ALUMN. */
    public static RequestPostProcessor asVerifiedAlumnUser(String keycloakId) {
        return SecurityMockMvcRequestPostProcessors.jwt()
                .jwt(jwt -> jwt.subject(keycloakId))
                .authorities(
                        new SimpleGrantedAuthority("ROLE_USER"), new SimpleGrantedAuthority("ROLE_VERIFIED_ALUMN"));
    }

    public static RequestPostProcessor asVerifiedAlumnUser() {
        return asVerifiedAlumnUser(UUID.randomUUID().toString());
    }

    public static RequestPostProcessor asAdmin(String keycloakId) {
        return SecurityMockMvcRequestPostProcessors.jwt()
                .jwt(jwt -> jwt.subject(keycloakId))
                .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
    }

    public static RequestPostProcessor asAdmin() {
        return asAdmin(UUID.randomUUID().toString());
    }
}
