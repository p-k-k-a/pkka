package pl.edu.agh.backend.notifications;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.reset;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import pl.edu.agh.backend.application.Application;
import pl.edu.agh.backend.application.ApplicationRepository;
import pl.edu.agh.backend.application.ApplicationStatus;
import pl.edu.agh.backend.application.Faculty;
import pl.edu.agh.backend.application.StudyType;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakRoleService;
import pl.edu.agh.backend.infrastructure.mail.MailService;
import pl.edu.agh.backend.notifications.expo.ExpoPushClient;
import pl.edu.agh.backend.notifications.expo.ExpoPushMessage;
import pl.edu.agh.backend.notifications.expo.SendOutcome;
import pl.edu.agh.backend.post.AdminPostResponse;
import pl.edu.agh.backend.post.AdminPostService;
import pl.edu.agh.backend.post.CreatePostRequest;
import pl.edu.agh.backend.post.PostAudience;
import pl.edu.agh.backend.post.UpdatePostRequest;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;

@SpringBootTest(properties = {"app.notifications.reminder-cron=-", "app.notifications.receipt-cron=-"})
@Testcontainers
@Import(PostNotificationTest.TestSecurityBeans.class)
class PostNotificationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    private static final long SEND_TIMEOUT_MS = 5000;

    private static final long QUIET_PERIOD_MS = 500;

    @MockitoBean
    private MailService mailService;

    @MockitoBean
    private ExpoPushClient expoPushClient;

    /** Nobody holds the role in Keycloak unless a test says so. */
    @MockitoBean
    private KeycloakRoleService keycloakRoleService;

    @Autowired
    private AdminPostService adminPostService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DeviceTokenRepository deviceTokenRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

    private final Caller admin = new Caller(UUID.randomUUID().toString(), Set.of("ADMIN"));

    @BeforeEach
    void setUp() {
        deviceTokenRepository.deleteAll();
        reset(mailService, expoPushClient);
        when(mailService.send(anyString(), anyString(), anyString(), anyMap())).thenReturn(true);
        when(expoPushClient.send(any())).thenReturn(new SendOutcome(Map.of(), Set.of()));
    }

    @Test
    void aNewPublicPost_isPushedToEveryDevice() {
        withDevice(saveUser(uniqueAddress("plain")), "ExponentPushToken[plain]");
        withDevice(approvedAlumn(uniqueAddress("alumn")), "ExponentPushToken[alumn]");

        AdminPostResponse post = create(PostAudience.PUBLIC);

        List<ExpoPushMessage> messages = captureSentMessages();
        assertThat(messages)
                .extracting(ExpoPushMessage::to)
                .containsExactlyInAnyOrder("ExponentPushToken[plain]", "ExponentPushToken[alumn]");
        assertThat(messages.getFirst())
                .isEqualTo(new ExpoPushMessage(
                        messages.getFirst().to(),
                        "Nowy wpis",
                        "Zjazd absolwentów",
                        "posts",
                        Map.of("type", "POST_PUBLISHED", "target", post.slug())));
    }

    @Test
    void aNewAlumniPost_isPushedOnlyToApprovedAlumni() {
        withDevice(saveUser(uniqueAddress("plain")), "ExponentPushToken[plain]");
        withDevice(approvedAlumn(uniqueAddress("alumn")), "ExponentPushToken[alumn]");

        create(PostAudience.ALUMNI);

        assertThat(captureSentMessages()).extracting(ExpoPushMessage::to).containsExactly("ExponentPushToken[alumn]");
    }

    @Test
    @SuppressWarnings("unchecked")
    void aNewPublicPost_isMailedToEveryone() {
        String address = uniqueAddress("anyone");
        saveUser(address);

        AdminPostResponse post = create(PostAudience.PUBLIC);

        ArgumentCaptor<Map<String, Object>> variables = ArgumentCaptor.forClass(Map.class);
        verify(mailService, timeout(SEND_TIMEOUT_MS))
                .send(eq(address), eq("Nowy wpis: Zjazd absolwentów"), eq("post-published"), variables.capture());
        verify(mailService, timeout(SEND_TIMEOUT_MS).times(usersWithAddress()))
                .send(anyString(), anyString(), eq("post-published"), anyMap());
        assertThat(variables.getValue())
                .containsEntry("title", "Zjazd absolwentów")
                .containsEntry("slug", post.slug());
    }

    @Test
    void aNewAlumniPost_isMailedOnlyToApprovedAlumni() {
        String alumn = uniqueAddress("alumn");
        String plain = uniqueAddress("plain");
        approvedAlumn(alumn);
        saveUser(plain);

        create(PostAudience.ALUMNI);

        verify(mailService, timeout(SEND_TIMEOUT_MS)).send(eq(alumn), anyString(), eq("post-published"), anyMap());
        verify(mailService, after(QUIET_PERIOD_MS).never())
                .send(eq(plain), anyString(), eq("post-published"), anyMap());
    }

    @Test
    void editingAPost_sendsNothing() {
        withDevice(saveUser(uniqueAddress("plain")), "ExponentPushToken[plain]");
        AdminPostResponse post = create(PostAudience.PUBLIC);
        verify(expoPushClient, timeout(SEND_TIMEOUT_MS)).send(any());
        verify(mailService, timeout(SEND_TIMEOUT_MS).times(usersWithAddress()))
                .send(anyString(), anyString(), eq("post-published"), anyMap());
        reset(mailService, expoPushClient);

        adminPostService.update(
                post.id(), new UpdatePostRequest("Nowy tytuł", "Nowa treść", null, PostAudience.PUBLIC));

        verify(expoPushClient, after(QUIET_PERIOD_MS).never()).send(any());
        verify(mailService, never()).send(anyString(), anyString(), anyString(), anyMap());
    }

    private AdminPostResponse create(PostAudience audience) {
        return adminPostService.create(
                admin, new CreatePostRequest("Zjazd absolwentów", "Zapraszamy.", null, audience));
    }

    private User saveUser(String email) {
        User user = new User();
        user.setKeycloakId(UUID.randomUUID().toString());
        user.setEmail(email);
        return userRepository.save(user);
    }

    private User approvedAlumn(String email) {
        User user = saveUser(email);
        applicationRepository.save(Application.builder()
                .applicant(user)
                .status(ApplicationStatus.APPROVED)
                .faculty(Faculty.WI)
                .fieldOfStudy("Informatyka")
                .studyType(StudyType.MASTER)
                .graduationYear(2020)
                .phoneNumber("+48123456789")
                .reviewedAt(Instant.parse("2021-06-15T10:00:00Z"))
                .build());
        return user;
    }

    private void withDevice(User user, String token) {
        deviceTokenRepository.save(DeviceToken.builder()
                .user(user)
                .token(token)
                .platform(DevicePlatform.ANDROID)
                .build());
    }

    private int usersWithAddress() {
        return (int) userRepository.findAll().stream()
                .filter(user -> user.getEmail() != null)
                .count();
    }

    private static String uniqueAddress(String name) {
        return name + "-" + UUID.randomUUID() + "@example.com";
    }

    @SuppressWarnings("unchecked")
    private List<ExpoPushMessage> captureSentMessages() {
        ArgumentCaptor<List<ExpoPushMessage>> captor = ArgumentCaptor.forClass(List.class);
        verify(expoPushClient, timeout(SEND_TIMEOUT_MS)).send(captor.capture());
        return captor.getValue();
    }

    @TestConfiguration
    static class TestSecurityBeans {
        @Bean
        ClientRegistrationRepository clientRegistrationRepository() {
            return mock(ClientRegistrationRepository.class);
        }

        @Bean
        JwtDecoder jwtDecoder() {
            return mock(JwtDecoder.class);
        }
    }
}
