package pl.edu.agh.backend.security.config;

import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/**
 * Accepts only access tokens issued to one of our own clients. The signature, issuer and expiry prove the token
 * came from our realm, but any client of that realm could have asked for it; {@code azp} (authorized party) names
 * the client it was issued to.
 *
 * <p>A bean of this type is added by Spring Boot to the validators of the resource server's {@code JwtDecoder}.
 */
@Component
class AuthorizedPartyValidator implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2Error FOREIGN_CLIENT = new OAuth2Error(
            OAuth2ErrorCodes.INVALID_TOKEN, "The token was issued to a client this API does not serve", null);

    private final Set<String> allowedClients;

    AuthorizedPartyValidator(
            @Value("${app.security.allowed-clients:pkka-web,pkka-mobile}") Set<String> allowedClients) {
        this.allowedClients = Set.copyOf(allowedClients);
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt token) {
        String authorizedParty = token.getClaimAsString("azp");
        return authorizedParty != null && allowedClients.contains(authorizedParty)
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(FOREIGN_CLIENT);
    }
}
