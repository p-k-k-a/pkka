package pl.edu.agh.backend.security.config;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserService;
import org.springframework.security.oauth2.client.oidc.web.logout.OidcClientInitiatedLogoutSuccessHandler;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import pl.edu.agh.backend.application.ApplicationRepository;
import pl.edu.agh.backend.security.Roles;
import pl.edu.agh.backend.security.WebPages;
import pl.edu.agh.backend.security.handler.BffAuthenticationSuccessHandler;
import pl.edu.agh.backend.security.handler.LoginFailureHandler;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    @Order(1)
    public SecurityFilterChain apiSecurityFilterChain(
            HttpSecurity http,
            JwtAuthenticationConverter jwtAuthenticationConverter,
            ApplicationRepository applicationRepository,
            CookieCsrfTokenRepository csrfTokenRepository,
            ProblemDetailResponses problems) {

        // session read when it exists (web), not created for mobile
        // CSRF enabled for web sessions, ignored for mobile and for callers without a session: a forged
        // request rides on the victim's session cookie, so with no session there is nothing to forge, and an
        // anonymous write is refused with 401 by the authorization below instead of 403 for a missing token

        http.securityMatcher("/api/**")
                .cors(Customizer.withDefaults())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .csrf(csrf -> csrf.csrfTokenRepository(csrfTokenRepository)
                        .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler())
                        .ignoringRequestMatchers(SecurityConfig::hasBearerToken)
                        .ignoringRequestMatchers(SecurityConfig::hasNoSession)
                        .ignoringRequestMatchers("/api/public/auth/refresh", "/api/public/auth/logout")
                        .ignoringRequestMatchers("/api/public/discord/interactions"))
                .addFilterAfter(new CsrfCookieFilter(), CsrfFilter.class)
                .addFilterAfter(
                        new ApprovedAlumnRoleFilter(applicationRepository), BearerTokenAuthenticationFilter.class)
                .authorizeHttpRequests(auth -> auth.requestMatchers("/api/public/**")
                        .permitAll()
                        .requestMatchers("/api/me", "/api/tags")
                        .authenticated()
                        .requestMatchers("/api/alumni/**")
                        .hasRole(Roles.VERIFIED_ALUMN)
                        .requestMatchers("/api/events/**", "/api/materials/**", "/api/surveys/**")
                        .hasRole(Roles.USER)
                        .requestMatchers("/api/admin/**")
                        .hasRole(Roles.ADMIN)
                        .anyRequest()
                        .hasRole(Roles.USER))
                // we as resource server validate JWT by Keycloak JWKS, if SecurityContext is filled
                // up from session,
                // that is skipped
                .exceptionHandling(e ->
                        e.authenticationEntryPoint(problems.unauthorized()).accessDeniedHandler(problems.forbidden()))
                .oauth2ResourceServer(rs -> rs.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter))
                        .authenticationEntryPoint(problems.unauthorized()));

        return http.build();
    }

    // Chain 2 — handles the rest of the traffic that Chain 1 didn't intercept /**  (Web
    // login/logout, Swagger, static paths),
    // direct access to discord authn flow via oauth2Login with DiscordByPassResolver
    @Bean
    @Order(2)
    public SecurityFilterChain webSecurityFilterChain(
            HttpSecurity http,
            ClientRegistrationRepository clientRegistrationRepository,
            OAuth2AuthorizationRequestResolver authorizationRequestResolver,
            BffAuthenticationSuccessHandler bffHandler,
            LoginFailureHandler loginFailureHandler,
            WebPages webPages,
            JwtDecoder jwtDecoder,
            CookieCsrfTokenRepository csrfTokenRepository) {

        OidcClientInitiatedLogoutSuccessHandler oidcLogout =
                new OidcClientInitiatedLogoutSuccessHandler(clientRegistrationRepository);
        oidcLogout.setPostLogoutRedirectUri("{baseUrl}/api/public/auth/post-logout");

        http.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .cors(Customizer.withDefaults())
                // The web app posts the sign-out with the token it reads from the XSRF-TOKEN cookie, as it is: the
                // backend renders no pages, so there is no token in a response body for BREACH to guess at.
                .csrf(csrf -> csrf.csrfTokenRepository(csrfTokenRepository)
                        .csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
                .authorizeHttpRequests(auth -> auth.requestMatchers(
                                "/",
                                "/login/**",
                                "/error",
                                "/oauth2/authorization/**",
                                "/login/oauth2/**",
                                "/v3/api-docs/**",
                                "/v3/api-docs.yaml",
                                "/swagger-ui/**",
                                "/swagger-ui.html")
                        .permitAll()
                        .anyRequest()
                        .authenticated())
                // The web app's sign-in page stands in for Spring Security's generated one, which is turned off.
                .oauth2Login(oauth2 -> oauth2.loginPage(webPages.login())
                        .authorizationEndpoint(ep -> ep.authorizationRequestResolver(authorizationRequestResolver))
                        .userInfoEndpoint(ui -> ui.oidcUserService(oidcUserService(jwtDecoder)))
                        .successHandler(bffHandler)
                        .failureHandler(loginFailureHandler))
                // POST only, with the CSRF token: a GET could be fired by any page, e.g. from an <img>.
                .logout(logout -> logout.logoutRequestMatcher(
                                PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, "/logout"))
                        .logoutSuccessHandler(oidcLogout)
                        .invalidateHttpSession(true)
                        .deleteCookies("JSESSIONID"));

        return http.build();
    }

    @Bean
    public JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(new KeycloakJwtRoleConverter());
        converter.setPrincipalClaimName("sub");
        return converter;
    }

    /** Web (oauth2Login) — OidcUserService is an AT roles reader */
    private OAuth2UserService<OidcUserRequest, OidcUser> oidcUserService(JwtDecoder atDecoder) {
        OidcUserService delegate = new OidcUserService();
        return request -> {
            OidcUser oidcUser = delegate.loadUser(request);
            Jwt at = atDecoder.decode(request.getAccessToken().getTokenValue());
            Set<GrantedAuthority> authorities = new HashSet<>(oidcUser.getAuthorities());
            authorities.addAll(extractRealmRoles(at.getClaims()));
            String nameAttr = request.getClientRegistration()
                    .getProviderDetails()
                    .getUserInfoEndpoint()
                    .getUserNameAttributeName();

            return new DefaultOidcUser(
                    List.copyOf(authorities), oidcUser.getIdToken(), oidcUser.getUserInfo(), nameAttr);
        };
    }

    /**
     * Extracts roles from the {@code realm_access.roles} claim. Mapping: "verified-alumn" -> ROLE_VERIFIED_ALUMN (dash
     * -> underscore). Used by both converters (Web and Mobile).
     */
    public static Set<GrantedAuthority> extractRealmRoles(Map<String, Object> claims) {
        @SuppressWarnings("unchecked")
        Map<String, Object> realmAccess = (Map<String, Object>) claims.get("realm_access");
        if (realmAccess == null) {
            return Set.of();
        }
        @SuppressWarnings("unchecked")
        List<String> roles = (List<String>) realmAccess.get("roles");
        if (roles == null) {
            return Set.of();
        }
        return roles.stream()
                .map(r -> new SimpleGrantedAuthority(
                        Roles.ROLE_PREFIX + r.toUpperCase(Locale.ROOT).replace("-", "_")))
                .collect(Collectors.toUnmodifiableSet());
    }

    /**
     * CSRF predicate - does the request carry the Authorization: Bearer header? Bearer is CSRF-safe by nature (not
     * automatically sent by the browser).
     */
    static boolean hasBearerToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        return header != null && header.startsWith("Bearer ");
    }

    /** CSRF predicate - no session (or an expired one), so there is no signed-in user to act for. */
    static boolean hasNoSession(HttpServletRequest request) {
        return request.getSession(false) == null;
    }

    /**
     * Internal converter for the Resource Server - delegates to extractRealmRoles. Used by
     * jwtAuthenticationConverter().
     */
    static class KeycloakJwtRoleConverter implements Converter<Jwt, Collection<GrantedAuthority>> {
        @Override
        public Collection<GrantedAuthority> convert(Jwt jwt) {
            return extractRealmRoles(jwt.getClaims());
        }
    }
}
