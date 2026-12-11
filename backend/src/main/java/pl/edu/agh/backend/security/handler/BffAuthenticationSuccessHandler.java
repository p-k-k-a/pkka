package pl.edu.agh.backend.security.handler;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import pl.edu.agh.backend.application.ApplicationService;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.security.Roles;
import pl.edu.agh.backend.user.UserProvisioningService;

@Component
@RequiredArgsConstructor
@Slf4j
public class BffAuthenticationSuccessHandler implements AuthenticationSuccessHandler {

    private static final String ADMIN_LANDING_PATH = "/dashboard/admin/applications";
    private static final String VERIFICATION_LANDING_PATH = "/dashboard/verification";
    private static final String TERMS_ACCEPTED_CLAIM = "terms_accepted_at";

    private final OAuth2AuthorizedClientService authorizedClientService;
    private final UserProvisioningService userProvisioningService;
    private final ApplicationService applicationService;

    @Value("${app.mobile.deep-link-scheme}")
    private String mobileDeepLinkScheme;

    @Value("${app.web.success-url}")
    private String webSuccessUrl;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest req, HttpServletResponse res, Authentication auth)
            throws IOException, ServletException {

        if (auth.getPrincipal() instanceof OidcUser oidc) {
            userProvisioningService.syncIdentityFromClaims(
                    oidc.getSubject(), oidc.getGivenName(), oidc.getFamilyName(), oidc.getEmail());
            userProvisioningService.recordTermsAcceptance(oidc.getSubject(), termsAcceptedAt(oidc));
            approveIfDiscordVouched(oidc.getSubject());
        }

        OAuth2AuthenticationToken token = (OAuth2AuthenticationToken) auth;
        String registrationId = token.getAuthorizedClientRegistrationId();

        if ("keycloak-mobile".equals(registrationId)) {
            handleMobile(req, res, token);
        } else {
            new SimpleUrlAuthenticationSuccessHandler(webLandingUrl(auth)).onAuthenticationSuccess(req, res, auth);
        }
    }

    /**
     * An admin lands on the applications, a verified alumn on {@code app.web.success-url}. Anyone else lands on
     * the verification page, which shows the form, the pending application or the rejection: the other
     * dashboard pages are locked for them. Approval is read from the database, as {@code ApprovedAlumnRoleFilter}
     * does, because the role in the token can be older than the approval.
     */
    private String webLandingUrl(Authentication auth) {
        Caller caller = Caller.from(auth);
        if (caller.hasRole(Roles.ADMIN)) {
            return URI.create(webSuccessUrl).resolve(ADMIN_LANDING_PATH).toString();
        }
        if (caller.hasRole(Roles.VERIFIED_ALUMN) || isApproved(caller.keycloakId())) {
            return webSuccessUrl;
        }
        return URI.create(webSuccessUrl).resolve(VERIFICATION_LANDING_PATH).toString();
    }

    private boolean isApproved(String keycloakId) {
        return keycloakId != null && applicationService.isApproved(keycloakId);
    }

    /**
     * Claim {@value #TERMS_ACCEPTED_CLAIM}: Keycloak's {@code terms_and_conditions} user attribute, in epoch seconds.
     * The mapper sends it as a number; a string is accepted too, in case the mapper's JSON type is left at String.
     */
    private static Instant termsAcceptedAt(OidcUser oidc) {
        Object value = oidc.getClaims().get(TERMS_ACCEPTED_CLAIM);
        if (value instanceof Number seconds) {
            return Instant.ofEpochSecond(seconds.longValue());
        }
        if (value instanceof String seconds && !seconds.isBlank()) {
            try {
                return Instant.ofEpochSecond(Long.parseLong(seconds.trim()));
            } catch (NumberFormatException ex) {
                log.warn("Ignored claim {} that is not epoch seconds: {}", TERMS_ACCEPTED_CLAIM, seconds);
            }
        }
        return null;
    }

    private void approveIfDiscordVouched(String keycloakId) {
        try {
            applicationService.approveIfDiscordVouched(keycloakId);
        } catch (RuntimeException ex) {
            log.warn("Discord verification at login failed for {}: {}", keycloakId, ex.getMessage());
        }
    }

    private void handleMobile(HttpServletRequest req, HttpServletResponse res, OAuth2AuthenticationToken token)
            throws IOException {

        String regId = token.getAuthorizedClientRegistrationId();

        OAuth2AuthorizedClient client = authorizedClientService.loadAuthorizedClient(regId, token.getName());

        if (client == null || client.getAccessToken() == null) {
            res.sendError(500, "Failed to retrieve access token");
            return;
        }

        String at = client.getAccessToken().getTokenValue();
        String rt = client.getRefreshToken() != null ? client.getRefreshToken().getTokenValue() : null;

        authorizedClientService.removeAuthorizedClient(regId, token.getName()); // mobile stateless approach

        SecurityContextHolder.clearContext();

        HttpSession session = req.getSession(false);
        if (session != null) {
            session.invalidate();
        }

        StringBuilder link = new StringBuilder(mobileDeepLinkScheme)
                .append(":///login#at=")
                .append(URLEncoder.encode(at, StandardCharsets.UTF_8));

        if (rt != null) {
            link.append("&rt=").append(URLEncoder.encode(rt, StandardCharsets.UTF_8));
        }

        log.debug("Mobile auth success — redirecting to deep link for user: {}", token.getName());
        res.sendRedirect(link.toString());
    }
}
