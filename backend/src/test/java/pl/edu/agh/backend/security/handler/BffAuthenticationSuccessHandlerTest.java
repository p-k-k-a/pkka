package pl.edu.agh.backend.security.handler;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.OAuth2AccessToken;
import org.springframework.security.oauth2.core.OAuth2RefreshToken;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.test.util.ReflectionTestUtils;
import pl.edu.agh.backend.application.ApplicationService;
import pl.edu.agh.backend.user.UserProvisioningService;

@ExtendWith(MockitoExtension.class)
class BffAuthenticationSuccessHandlerTest {

    @Mock
    private OAuth2AuthorizedClientService authorizedClientService;

    @Mock
    private UserProvisioningService userProvisioningService;

    @Mock
    private ApplicationService applicationService;

    @InjectMocks
    private BffAuthenticationSuccessHandler handler;

    private MockHttpServletRequest request;
    private MockHttpServletResponse response;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(handler, "mobileDeepLinkScheme", "myapp");
        ReflectionTestUtils.setField(handler, "webSuccessUrl", "http://localhost:3000/dashboard");
        request = new MockHttpServletRequest();
        response = new MockHttpServletResponse();
        SecurityContextHolder.clearContext();
    }

    @Test
    void webLoginSyncsIdentityAndSendsAnApprovedAlumnToTheSuccessUrl() throws Exception {
        OidcUser oidcUser = oidcUser("kc-web-user");
        OAuth2AuthenticationToken auth = new OAuth2AuthenticationToken(oidcUser, List.of(), "keycloak-web");
        when(applicationService.isApproved("kc-web-user")).thenReturn(true);

        handler.onAuthenticationSuccess(request, response, auth);

        verify(userProvisioningService).syncIdentityFromClaims("kc-web-user", "Jan", "Kowalski", "jan@example.com");
        assertThat(response.getRedirectedUrl()).isEqualTo("http://localhost:3000/dashboard");
    }

    @Test
    void webLoginSendsAnAlumnWithTheRoleToTheSuccessUrl() throws Exception {
        List<GrantedAuthority> alumnRole = List.of(new SimpleGrantedAuthority("ROLE_VERIFIED_ALUMN"));
        OAuth2AuthenticationToken auth =
                new OAuth2AuthenticationToken(oidcUser("kc-alumn", alumnRole), alumnRole, "keycloak-web");

        handler.onAuthenticationSuccess(request, response, auth);

        assertThat(response.getRedirectedUrl()).isEqualTo("http://localhost:3000/dashboard");
    }

    @Test
    void webLoginSendsAnUnverifiedUserToTheVerification() throws Exception {
        OAuth2AuthenticationToken auth =
                new OAuth2AuthenticationToken(oidcUser("kc-new-user"), List.of(), "keycloak-web");

        handler.onAuthenticationSuccess(request, response, auth);

        assertThat(response.getRedirectedUrl()).isEqualTo("http://localhost:3000/dashboard/verification");
    }

    @Test
    void webLoginSendsAnAdminToTheApplications() throws Exception {
        List<GrantedAuthority> adminRole = List.of(new SimpleGrantedAuthority("ROLE_ADMIN"));
        OAuth2AuthenticationToken auth =
                new OAuth2AuthenticationToken(oidcUser("kc-admin", adminRole), adminRole, "keycloak-web");

        handler.onAuthenticationSuccess(request, response, auth);

        assertThat(response.getRedirectedUrl()).isEqualTo("http://localhost:3000/dashboard/admin/applications");
    }

    @Test
    void loginApprovesAUserVouchedForByDiscord() throws Exception {
        OAuth2AuthenticationToken auth =
                new OAuth2AuthenticationToken(oidcUser("kc-web-user"), List.of(), "keycloak-web");

        handler.onAuthenticationSuccess(request, response, auth);

        verify(applicationService).approveIfDiscordVouched("kc-web-user");
    }

    @Test
    void aFailedDiscordCheckStillLogsTheUserIn() throws Exception {
        OAuth2AuthenticationToken auth =
                new OAuth2AuthenticationToken(oidcUser("kc-web-user"), List.of(), "keycloak-web");
        doThrow(new IllegalStateException("Discord is down"))
                .when(applicationService)
                .approveIfDiscordVouched("kc-web-user");

        handler.onAuthenticationSuccess(request, response, auth);

        assertThat(response.getRedirectedUrl()).isEqualTo("http://localhost:3000/dashboard/verification");
    }

    @Test
    void mobileLoginRedirectsToDeepLinkWithTokensAndInvalidatesSession() throws Exception {
        OidcUser oidcUser = oidcUser("kc-mobile-user");
        OAuth2AuthenticationToken auth = new OAuth2AuthenticationToken(oidcUser, List.of(), "keycloak-mobile");

        MockHttpSession session = (MockHttpSession) request.getSession(true);
        session.setAttribute("marker", "present");

        OAuth2AuthorizedClient client = mock(OAuth2AuthorizedClient.class);
        when(client.getAccessToken())
                .thenReturn(new OAuth2AccessToken(
                        OAuth2AccessToken.TokenType.BEARER,
                        "access-token-value",
                        Instant.now(),
                        Instant.now().plusSeconds(3600)));
        when(client.getRefreshToken()).thenReturn(new OAuth2RefreshToken("refresh-token-value", Instant.now()));
        when(authorizedClientService.loadAuthorizedClient("keycloak-mobile", auth.getName()))
                .thenReturn(client);

        handler.onAuthenticationSuccess(request, response, auth);

        assertThat(response.getRedirectedUrl()).startsWith("myapp:///login#at=");
        assertThat(response.getRedirectedUrl()).contains("rt=");
        verify(authorizedClientService).removeAuthorizedClient("keycloak-mobile", auth.getName());
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
        assertThat(session.isInvalid()).isTrue();
    }

    @Test
    void mobileLoginReturns500WhenAuthorizedClientMissing() throws Exception {
        OidcUser oidcUser = oidcUser("kc-mobile-user");
        OAuth2AuthenticationToken auth = new OAuth2AuthenticationToken(oidcUser, List.of(), "keycloak-mobile");
        when(authorizedClientService.loadAuthorizedClient("keycloak-mobile", auth.getName()))
                .thenReturn(null);

        handler.onAuthenticationSuccess(request, response, auth);

        assertThat(response.getStatus()).isEqualTo(500);
    }

    @Test
    void loginRecordsWhenTheUserAcceptedTheTerms() throws Exception {
        OidcUser oidcUser = oidcUser("kc-web-user", List.of(), Map.of("terms_accepted_at", 1796663208L));
        OAuth2AuthenticationToken auth = new OAuth2AuthenticationToken(oidcUser, List.of(), "keycloak-web");

        handler.onAuthenticationSuccess(request, response, auth);

        verify(userProvisioningService).recordTermsAcceptance("kc-web-user", Instant.parse("2026-12-07T17:06:48Z"));
    }

    @Test
    void loginReadsTheTermsTimeSentAsAString() throws Exception {
        OidcUser oidcUser = oidcUser("kc-web-user", List.of(), Map.of("terms_accepted_at", "1796663208"));
        OAuth2AuthenticationToken auth = new OAuth2AuthenticationToken(oidcUser, List.of(), "keycloak-web");

        handler.onAuthenticationSuccess(request, response, auth);

        verify(userProvisioningService).recordTermsAcceptance("kc-web-user", Instant.parse("2026-12-07T17:06:48Z"));
    }

    @Test
    void loginWithoutTheTermsClaimRecordsNoTime() throws Exception {
        OAuth2AuthenticationToken auth =
                new OAuth2AuthenticationToken(oidcUser("kc-web-user"), List.of(), "keycloak-web");

        handler.onAuthenticationSuccess(request, response, auth);

        verify(userProvisioningService).recordTermsAcceptance("kc-web-user", null);
    }

    @Test
    void aMalformedTermsClaimStillLogsTheUserIn() throws Exception {
        OidcUser oidcUser = oidcUser("kc-web-user", List.of(), Map.of("terms_accepted_at", "yesterday"));
        OAuth2AuthenticationToken auth = new OAuth2AuthenticationToken(oidcUser, List.of(), "keycloak-web");

        handler.onAuthenticationSuccess(request, response, auth);

        verify(userProvisioningService).recordTermsAcceptance("kc-web-user", null);
        assertThat(response.getRedirectedUrl()).isEqualTo("http://localhost:3000/dashboard/verification");
    }

    private static OidcUser oidcUser(String subject) {
        return oidcUser(subject, List.of());
    }

    private static OidcUser oidcUser(String subject, List<GrantedAuthority> authorities) {
        return oidcUser(subject, authorities, Map.of());
    }

    private static OidcUser oidcUser(
            String subject, List<GrantedAuthority> authorities, Map<String, Object> extraClaims) {
        Map<String, Object> claims = new HashMap<>(extraClaims);
        claims.putAll(Map.of(
                "sub", subject,
                "email", "jan@example.com",
                "given_name", "Jan",
                "family_name", "Kowalski"));
        OidcIdToken idToken =
                new OidcIdToken("id-token", Instant.now(), Instant.now().plusSeconds(3600), claims);
        return new DefaultOidcUser(authorities, idToken);
    }
}
