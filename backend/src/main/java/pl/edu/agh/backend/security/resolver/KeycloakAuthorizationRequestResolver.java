package pl.edu.agh.backend.security.resolver;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestCustomizers;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.core.endpoint.OAuth2AuthorizationRequest;

/**
 * Builds the redirect to Keycloak's login for web and mobile: PKCE, plus what the app asked for in the query.
 * {@code ?idp=discord} skips the login form, {@code ?link=discord} links Discord to the signed-in account,
 * {@code ?register=true} opens the registration form and {@code ?theme=light|dark} sets the login pages' colours.
 */
@Configuration
@RequiredArgsConstructor
public class KeycloakAuthorizationRequestResolver {

    private static final String DISCORD = "discord";
    private static final Set<String> THEMES = Set.of("light", "dark");
    private static final String THEME_PARAMETER = "pkka_theme";

    @Bean
    public OAuth2AuthorizationRequestResolver authorizationRequestResolver(ClientRegistrationRepository repo) {
        DefaultOAuth2AuthorizationRequestResolver resolver =
                new DefaultOAuth2AuthorizationRequestResolver(repo, "/oauth2/authorization");

        resolver.setAuthorizationRequestCustomizer(OAuth2AuthorizationRequestCustomizers.withPkce());

        return new OAuth2AuthorizationRequestResolver() {
            @Override
            public OAuth2AuthorizationRequest resolve(HttpServletRequest request) {
                return applyTheme(request, applyIdpHint(request, resolver.resolve(request)));
            }

            @Override
            public OAuth2AuthorizationRequest resolve(HttpServletRequest request, String clientRegistrationId) {
                return applyTheme(request, applyIdpHint(request, resolver.resolve(request, clientRegistrationId)));
            }

            // ?theme=light|dark: the colour scheme the user picked in the app. Keycloak ignores the unknown
            // parameter, but it stays in the URL of its first page, where the login theme's pkka.js reads it,
            // so the login pages match the app instead of the browser's own setting.
            private OAuth2AuthorizationRequest applyTheme(
                    HttpServletRequest request, OAuth2AuthorizationRequest authReq) {
                String theme = request.getParameter("theme");
                if (authReq == null || theme == null || !THEMES.contains(theme)) {
                    return authReq;
                }
                return withParameter(authReq, THEME_PARAMETER, theme);
            }

            private OAuth2AuthorizationRequest applyIdpHint(
                    HttpServletRequest request, OAuth2AuthorizationRequest authReq) {
                if (authReq == null) {
                    return null;
                }

                // ?link=discord: the signed-in user links Discord to this account (Keycloak's
                // application-initiated action), whatever address the Discord account uses. Keycloak
                // asks for a login first when its session is gone, then returns to the usual callback.
                if (DISCORD.equalsIgnoreCase(request.getParameter("link"))) {
                    return withParameter(authReq, "kc_action", "idp_link:" + DISCORD);
                }

                if (DISCORD.equalsIgnoreCase(request.getParameter("idp"))) {
                    return withParameter(authReq, "kc_idp_hint", DISCORD);
                }

                // ?register=true: "Zarejestruj się" opens Keycloak's registration form straight away instead of
                // the login page with its "Załóż konto" link (OIDC prompt=create).
                if ("true".equalsIgnoreCase(request.getParameter("register"))) {
                    return withParameter(authReq, "prompt", "create");
                }

                return authReq;
            }
        };
    }

    private static OAuth2AuthorizationRequest withParameter(
            OAuth2AuthorizationRequest authReq, String name, String value) {
        return OAuth2AuthorizationRequest.from(authReq)
                .additionalParameters(params -> params.put(name, value))
                .build();
    }
}
