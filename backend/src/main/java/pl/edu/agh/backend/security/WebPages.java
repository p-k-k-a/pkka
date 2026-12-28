package pl.edu.agh.backend.security;

import java.net.URI;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Addresses of web app pages the backend sends browsers to. All of them are taken from the origin of
 * {@code app.web.success-url}, so no further setting is needed.
 */
@Component
public class WebPages {

    private final URI origin;

    public WebPages(@Value("${app.web.success-url}") String successUrl) {
        this.origin = URI.create(successUrl).resolve("/");
    }

    public String home() {
        return origin.toString();
    }

    public String login() {
        return origin.resolve("/login").toString();
    }

    /** The web login page with a reason the web app explains, e.g. {@code session_expired}. */
    public String login(String error) {
        return login() + "?error=" + error;
    }
}
