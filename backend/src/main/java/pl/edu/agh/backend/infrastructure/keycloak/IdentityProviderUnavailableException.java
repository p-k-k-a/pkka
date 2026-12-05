package pl.edu.agh.backend.infrastructure.keycloak;

/** Keycloak could not be asked something the request cannot go on without. */
public class IdentityProviderUnavailableException extends RuntimeException {

    public IdentityProviderUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
