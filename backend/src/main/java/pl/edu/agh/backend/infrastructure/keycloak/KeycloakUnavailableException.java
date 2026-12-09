package pl.edu.agh.backend.infrastructure.keycloak;

/** Keycloak's admin API could not answer, so nothing is known about the user's state there. */
public class KeycloakUnavailableException extends RuntimeException {

    public KeycloakUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}
