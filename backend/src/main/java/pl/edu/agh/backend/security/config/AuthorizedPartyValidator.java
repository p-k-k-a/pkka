package pl.edu.agh.backend.security.config;

import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.bind.Bindable;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.security.oauth2.client.autoconfigure.OAuth2ClientProperties.Registration;
import org.springframework.core.env.Environment;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

/**
 * Accepts only access tokens issued to one of our own clients. The signature, issuer and expiry prove the token
 * came from our realm, but any client of that realm could have asked for it; {@code azp} (authorized party) names
 * the client it was issued to. The clients are the ones registered under
 * {@code spring.security.oauth2.client.registration}, so a new one is accepted once it is registered there.
 *
 * <p>A bean of this type is added by Spring Boot to the validators of the resource server's {@code JwtDecoder}.
 */
@Component
class AuthorizedPartyValidator implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2Error FOREIGN_CLIENT = new OAuth2Error(
            OAuth2ErrorCodes.INVALID_TOKEN, "The token was issued to a client this API does not serve", null);

    private static final String REGISTRATIONS = "spring.security.oauth2.client.registration";

    private final Set<String> allowedClients;

    @Autowired
    AuthorizedPartyValidator(Environment environment) {
        this(clientIds(environment));
    }

    AuthorizedPartyValidator(Set<String> allowedClients) {
        if (allowedClients.isEmpty()) {
            throw new IllegalStateException("No OAuth2 client is registered, so no token could be accepted");
        }
        this.allowedClients = Set.copyOf(allowedClients);
    }

    /** Read from the properties, not the registration repository, which tests swap for a mock. */
    private static Set<String> clientIds(Environment environment) {
        return Binder.get(environment)
                .bind(REGISTRATIONS, Bindable.mapOf(String.class, Registration.class))
                .orElse(Map.of())
                .values()
                .stream()
                .map(Registration::getClientId)
                .filter(Objects::nonNull)
                .collect(Collectors.toUnmodifiableSet());
    }

    @Override
    public OAuth2TokenValidatorResult validate(Jwt token) {
        String authorizedParty = token.getClaimAsString("azp");
        return authorizedParty != null && allowedClients.contains(authorizedParty)
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(FOREIGN_CLIENT);
    }
}
