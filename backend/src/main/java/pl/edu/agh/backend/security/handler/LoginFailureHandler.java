package pl.edu.agh.backend.security.handler;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.stereotype.Component;
import pl.edu.agh.backend.security.WebPages;

/**
 * Sends a failed sign-in back to the app it started in instead of Spring Security's own {@code /login} page.
 *
 * <p>The common case is a sign-in finished in another browser tab: Keycloak's e-mail verification link
 * completes the flow in a fresh tab, where no authorization request was saved
 * ({@code authorization_request_not_found}). The address is confirmed by then, so the user only has to sign
 * in again; the web app says so for {@link #SESSION_EXPIRED}.
 */
@Component
@Slf4j
public class LoginFailureHandler implements AuthenticationFailureHandler {

    public static final String SESSION_EXPIRED = "session_expired";
    public static final String FAILED = "failed";

    private static final String AUTHORIZATION_REQUEST_NOT_FOUND = "authorization_request_not_found";
    private static final String MOBILE_CALLBACK_SUFFIX = "/keycloak-mobile";

    private final WebPages webPages;
    private final String mobileDeepLinkScheme;

    public LoginFailureHandler(
            WebPages webPages, @Value("${app.mobile.deep-link-scheme}") String mobileDeepLinkScheme) {
        this.webPages = webPages;
        this.mobileDeepLinkScheme = mobileDeepLinkScheme;
    }

    @Override
    public void onAuthenticationFailure(
            HttpServletRequest request, HttpServletResponse response, AuthenticationException exception)
            throws IOException {
        String error = isMissingAuthorizationRequest(exception) ? SESSION_EXPIRED : FAILED;
        log.info("Sign-in failed ({}): {}", error, exception.getMessage());
        if (request.getRequestURI().endsWith(MOBILE_CALLBACK_SUFFIX)) {
            // The app's sign-in screen; it says why, like the web, and starts a new sign-in from there. The
            // reason goes in the fragment, as the tokens do on success.
            response.sendRedirect(mobileDeepLinkScheme + ":///login#error=" + error);
        } else {
            response.sendRedirect(webPages.login(error));
        }
    }

    private static boolean isMissingAuthorizationRequest(AuthenticationException exception) {
        return exception instanceof OAuth2AuthenticationException oauth2
                && AUTHORIZATION_REQUEST_NOT_FOUND.equals(oauth2.getError().getErrorCode());
    }
}
