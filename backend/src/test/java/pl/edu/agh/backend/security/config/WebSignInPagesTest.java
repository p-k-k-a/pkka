package pl.edu.agh.backend.security.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.redirectedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static pl.edu.agh.backend.support.JwtTestSupport.asUser;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import pl.edu.agh.backend.support.TestSecurityConfig;

/** What a browser or an anonymous caller gets instead of Spring's own pages. */
@SpringBootTest(
        properties = {"app.web.success-url=https://pkka.example/dashboard/profile", "app.mobile.deep-link-scheme=pkka"})
@AutoConfigureMockMvc
@Testcontainers
@Transactional
@Import(TestSecurityConfig.class)
class WebSignInPagesTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @Autowired
    private MockMvc mockMvc;

    @Test
    void theApiHostRootRedirectsToTheWebApp() throws Exception {
        mockMvc.perform(get("/")).andExpect(status().isFound()).andExpect(redirectedUrl("https://pkka.example/"));
    }

    @Test
    void springsOwnSignInPageRedirectsToTheWebOne() throws Exception {
        mockMvc.perform(get("/login"))
                .andExpect(status().isFound())
                .andExpect(redirectedUrl("https://pkka.example/login"));
    }

    @Test
    void aSignInFinishedInAnotherTabLandsOnTheWebSignInPage() throws Exception {
        // E.g. Keycloak's e-mail verification link: the authorization request was saved in another session.
        mockMvc.perform(get("/login/oauth2/code/keycloak-web")
                        .param("code", "abc")
                        .param("state", "xyz"))
                .andExpect(status().isFound())
                .andExpect(redirectedUrl("https://pkka.example/login?error=session_expired"));
    }

    @Test
    void aFailedMobileSignInGoesBackToTheApp() throws Exception {
        mockMvc.perform(get("/login/oauth2/code/keycloak-mobile")
                        .param("code", "abc")
                        .param("state", "xyz"))
                .andExpect(status().isFound())
                .andExpect(redirectedUrl("pkka:///login#error=session_expired"));
    }

    @Test
    void anUnknownApiPathIsAJsonProblem() throws Exception {
        mockMvc.perform(get("/api/no-such-endpoint").with(asUser()))
                .andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.title").value("Not found"));
    }

    @Test
    void anIdThatIsNotAUuidIsAJsonProblem() throws Exception {
        mockMvc.perform(get("/api/events/{eventId}/registration", "not-a-uuid").with(asUser()))
                .andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    void aWrongHttpMethodIsAJsonProblem() throws Exception {
        mockMvc.perform(put("/api/events/{eventId}/registration", UUID.randomUUID())
                        .with(asUser()))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
    }

    @Test
    void anAnonymousWriteIsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/events/{id}/registration", UUID.randomUUID()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void aWriteFromASessionWithoutTheCsrfTokenIsStillForbidden() throws Exception {
        mockMvc.perform(post("/api/events/{id}/registration", UUID.randomUUID()).session(new MockHttpSession()))
                .andExpect(status().isForbidden());
    }

    @Test
    void aBrowserWithoutASessionGetsAJsonProblemNotTheWhitelabelPage() throws Exception {
        mockMvc.perform(get("/api/me").accept(MediaType.TEXT_HTML))
                .andExpect(status().isUnauthorized())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.instance").value("/api/me"));
    }

    @Test
    void aUserWithoutTheRoleGetsAJsonProblem() throws Exception {
        mockMvc.perform(get("/api/admin/events").with(asUser()))
                .andExpect(status().isForbidden())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void signingOutWithAGetDoesNothing() throws Exception {
        var response = mockMvc.perform(get("/logout")).andReturn().getResponse();

        assertThat(response.getHeaders("Set-Cookie")).noneMatch(cookie -> cookie.startsWith("JSESSIONID="));
    }
}
