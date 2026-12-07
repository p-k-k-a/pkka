package pl.edu.agh.backend.security.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.Jwt;

class AuthorizedPartyValidatorTest {

    private final AuthorizedPartyValidator validator = new AuthorizedPartyValidator(Set.of("pkka-web", "pkka-mobile"));

    @Test
    void acceptsATokenOfOurWebClient() {
        assertThat(validator.validate(token("pkka-web")).hasErrors()).isFalse();
    }

    @Test
    void acceptsATokenOfOurMobileClient() {
        assertThat(validator.validate(token("pkka-mobile")).hasErrors()).isFalse();
    }

    @Test
    void refusesATokenOfAnotherClientOfTheSameRealm() {
        assertThat(validator.validate(token("some-other-app")).getErrors())
                .singleElement()
                .satisfies(error -> assertThat(error.getErrorCode()).isEqualTo("invalid_token"));
    }

    @Test
    void refusesATokenWithoutAnAuthorizedParty() {
        Jwt token = Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("user")
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();

        assertThat(validator.validate(token).hasErrors()).isTrue();
    }

    private static Jwt token(String authorizedParty) {
        return Jwt.withTokenValue("token")
                .header("alg", "RS256")
                .subject("user")
                .claim("azp", authorizedParty)
                .issuedAt(Instant.now())
                .expiresAt(Instant.now().plusSeconds(300))
                .build();
    }
}
