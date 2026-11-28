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
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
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
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import pl.edu.agh.backend.event.Audience;
import pl.edu.agh.backend.event.Event;
import pl.edu.agh.backend.event.EventRepository;
import pl.edu.agh.backend.event.EventType;
import pl.edu.agh.backend.event.registration.EventRegistration;
import pl.edu.agh.backend.event.registration.EventRegistrationRepository;
import pl.edu.agh.backend.event.registration.EventRegistrationStatus;
import pl.edu.agh.backend.infrastructure.mail.MailService;
import pl.edu.agh.backend.notifications.expo.ExpoPushClient;
import pl.edu.agh.backend.notifications.expo.ExpoPushMessage;
import pl.edu.agh.backend.notifications.expo.SendOutcome;
import pl.edu.agh.backend.survey.EventFeedbackSurveyRequest;
import pl.edu.agh.backend.survey.EventSurveyService;
import pl.edu.agh.backend.survey.QuestionType;
import pl.edu.agh.backend.survey.SurveyQuestionRequest;
import pl.edu.agh.backend.survey.SurveyRepository;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;

/** No {@code @Transactional}: the mail goes out on commit, which a rolled-back test never reaches. */
@SpringBootTest(
        properties = {
            "app.notifications.reminder-cron=-",
            "app.notifications.receipt-cron=-",
            "app.notifications.survey-cron=-"
        })
@Testcontainers
@Import(SurveyOpenedNotifierTest.TestSecurityBeans.class)
class SurveyOpenedNotifierTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    private static final long SEND_TIMEOUT_MS = 5000;
    private static final long QUIET_PERIOD_MS = 500;

    private static final EventFeedbackSurveyRequest RATING =
            new EventFeedbackSurveyRequest(List.of(new SurveyQuestionRequest(
                    "Jak oceniasz to wydarzenie?",
                    QuestionType.SINGLE_CHOICE,
                    List.of("1", "2", "3", "4", "5"),
                    List.of())));

    @MockitoBean
    private MailService mailService;

    @MockitoBean
    private ExpoPushClient expoPushClient;

    @Autowired
    private SurveyOpenedNotifier surveyOpenedNotifier;

    @Autowired
    private EventSurveyService eventSurveyService;

    @Autowired
    private SurveyRepository surveyRepository;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private EventRegistrationRepository eventRegistrationRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private DeviceTokenRepository deviceTokenRepository;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @BeforeEach
    void setUp() {
        reset(mailService, expoPushClient);
        when(mailService.send(anyString(), anyString(), anyString(), anyMap())).thenReturn(true);
        when(expoPushClient.send(any())).thenReturn(new SendOutcome(Map.of(), Set.of()));
    }

    @Test
    @SuppressWarnings("unchecked")
    void anEndedEventsParticipantsHearOnceThatItsSurveyOpened() {
        Event event = eventEndingAt(Instant.now().minus(1, ChronoUnit.HOURS));
        String participant = uniqueAddress("participant");
        register(event, userWithDevice(participant), EventRegistrationStatus.REGISTERED);
        String waiting = uniqueAddress("waiting");
        register(event, userWithDevice(waiting), EventRegistrationStatus.WAITLISTED);
        UUID surveyId = addSurvey(event);

        surveyOpenedNotifier.notifyOpenedSurveys();

        ArgumentCaptor<Map<String, Object>> variables = ArgumentCaptor.forClass(Map.class);
        verify(mailService, timeout(SEND_TIMEOUT_MS))
                .send(
                        eq(participant),
                        eq("Jak było? Oceń wydarzenie: Warsztaty"),
                        eq("survey-opened"),
                        variables.capture());
        assertThat(variables.getValue())
                .containsEntry("title", "Warsztaty")
                .containsEntry("surveyId", surveyId.toString())
                .containsKey("surveyEndsAt");
        verify(mailService, after(QUIET_PERIOD_MS).never()).send(eq(waiting), anyString(), anyString(), anyMap());

        ArgumentCaptor<List<ExpoPushMessage>> pushed = ArgumentCaptor.forClass(List.class);
        verify(expoPushClient).send(pushed.capture());
        assertThat(pushed.getValue()).singleElement().satisfies(message -> {
            assertThat(message.title()).isEqualTo("Jak było?");
            assertThat(message.data())
                    .containsEntry("type", NotificationType.SURVEY_OPENED.name())
                    .containsEntry("target", surveyId.toString());
        });
        assertThat(surveyRepository.findById(surveyId).orElseThrow().getParticipantsNotifiedAt())
                .isNotNull();

        // The next run finds nothing left to say.
        surveyOpenedNotifier.notifyOpenedSurveys();
        verify(mailService, after(QUIET_PERIOD_MS).times(1)).send(anyString(), anyString(), anyString(), anyMap());
        verify(expoPushClient, times(1)).send(any());
    }

    @Test
    void nobodyHearsBeforeTheEventEnds() {
        Event event = eventEndingAt(Instant.now().plus(1, ChronoUnit.HOURS));
        register(event, userWithDevice(uniqueAddress("early")), EventRegistrationStatus.REGISTERED);
        UUID surveyId = addSurvey(event);

        surveyOpenedNotifier.notifyOpenedSurveys();

        verify(mailService, after(QUIET_PERIOD_MS).never()).send(anyString(), anyString(), anyString(), anyMap());
        verify(expoPushClient, never()).send(any());
        assertThat(surveyRepository.findById(surveyId).orElseThrow().getParticipantsNotifiedAt())
                .isNull();
    }

    private UUID addSurvey(Event event) {
        transactionTemplate.executeWithoutResult(transaction -> eventSurveyService.sync(event, RATING, null));
        return surveyRepository.findByEventId(event.getId()).orElseThrow().getId();
    }

    private Event eventEndingAt(Instant endsAt) {
        return eventRepository.save(Event.builder()
                .title("Warsztaty")
                .slug("warsztaty-" + UUID.randomUUID())
                .type(EventType.ONLINE)
                .startsAt(endsAt.minus(2, ChronoUnit.HOURS))
                .endsAt(endsAt)
                .audience(Audience.PUBLIC)
                .build());
    }

    private User userWithDevice(String email) {
        User user = new User();
        user.setKeycloakId(UUID.randomUUID().toString());
        user.setEmail(email);
        User saved = userRepository.save(user);
        deviceTokenRepository.save(DeviceToken.builder()
                .user(saved)
                .token("ExponentPushToken[" + UUID.randomUUID() + "]")
                .platform(DevicePlatform.ANDROID)
                .build());
        return saved;
    }

    private void register(Event event, User user, EventRegistrationStatus status) {
        eventRegistrationRepository.save(EventRegistration.builder()
                .event(event)
                .user(user)
                .status(status)
                .build());
    }

    /** Users from other tests stay in the database, so each test mails its own unique address. */
    private static String uniqueAddress(String name) {
        return name + "-" + UUID.randomUUID() + "@example.com";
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
