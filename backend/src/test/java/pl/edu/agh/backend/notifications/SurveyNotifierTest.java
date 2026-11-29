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
import pl.edu.agh.backend.application.Application;
import pl.edu.agh.backend.application.ApplicationRepository;
import pl.edu.agh.backend.application.ApplicationStatus;
import pl.edu.agh.backend.application.Faculty;
import pl.edu.agh.backend.application.StudyType;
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
import pl.edu.agh.backend.survey.AdminSurveyResponse;
import pl.edu.agh.backend.survey.AdminSurveyService;
import pl.edu.agh.backend.survey.CreateSurveyRequest;
import pl.edu.agh.backend.survey.EventFeedbackSurveyRequest;
import pl.edu.agh.backend.survey.EventSurveyService;
import pl.edu.agh.backend.survey.QuestionType;
import pl.edu.agh.backend.survey.SurveyActivatedEvent;
import pl.edu.agh.backend.survey.SurveyActivationScheduler;
import pl.edu.agh.backend.survey.SurveyAudience;
import pl.edu.agh.backend.survey.SurveyAvailabilityRequest;
import pl.edu.agh.backend.survey.SurveyQuestionRequest;
import pl.edu.agh.backend.survey.SurveyRepository;
import pl.edu.agh.backend.survey.SurveyStatus;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;

/** No {@code @Transactional}: the notifications go out on commit, which a rolled-back test never reaches. */
@SpringBootTest(
        properties = {
            "app.notifications.reminder-cron=-",
            "app.notifications.receipt-cron=-",
            "app.notifications.survey-cron=-"
        })
@Testcontainers
@Import(SurveyNotifierTest.TestSecurityBeans.class)
class SurveyNotifierTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    private static final long SEND_TIMEOUT_MS = 5000;
    private static final long QUIET_PERIOD_MS = 500;

    private static final List<SurveyQuestionRequest> RATING = List.of(new SurveyQuestionRequest(
            "Jak oceniasz to wydarzenie?", QuestionType.SINGLE_CHOICE, List.of("1", "2", "3", "4", "5"), List.of()));

    @MockitoBean
    private MailService mailService;

    @MockitoBean
    private ExpoPushClient expoPushClient;

    @Autowired
    private SurveyActivationScheduler surveyActivationScheduler;

    @Autowired
    private SurveyNotifier surveyNotifier;

    @Autowired
    private EventSurveyService eventSurveyService;

    @Autowired
    private AdminSurveyService adminSurveyService;

    @Autowired
    private SurveyRepository surveyRepository;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private EventRegistrationRepository eventRegistrationRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ApplicationRepository applicationRepository;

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
    void theEndOfAnEventOpensItsSurveyAndTellsTheParticipantsOnce() {
        Event event = eventEndingAt(Instant.now().plus(1, ChronoUnit.HOURS));
        String participant = uniqueAddress("participant");
        register(event, userWithDevice(participant), EventRegistrationStatus.REGISTERED);
        String waiting = uniqueAddress("waiting");
        register(event, userWithDevice(waiting), EventRegistrationStatus.WAITLISTED);
        UUID surveyId = addSurvey(event);
        assertThat(surveyRepository.findById(surveyId).orElseThrow().getStatus())
                .isEqualTo(SurveyStatus.SCHEDULED);

        // Nothing to open while the event lasts.
        surveyActivationScheduler.openSurveysOfEndedEvents();
        verify(mailService, after(QUIET_PERIOD_MS).never()).send(anyString(), anyString(), anyString(), anyMap());

        endNow(event);
        surveyActivationScheduler.openSurveysOfEndedEvents();

        assertThat(surveyRepository.findById(surveyId).orElseThrow().getStatus())
                .isEqualTo(SurveyStatus.ACTIVE);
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

        // Closing and reopening it tells nobody again.
        Instant deadline = Instant.now().plus(3, ChronoUnit.DAYS);
        adminSurveyService.updateAvailability(surveyId, new SurveyAvailabilityRequest(SurveyStatus.CLOSED, deadline));
        adminSurveyService.updateAvailability(surveyId, new SurveyAvailabilityRequest(SurveyStatus.ACTIVE, deadline));
        surveyActivationScheduler.openSurveysOfEndedEvents();
        verify(mailService, after(QUIET_PERIOD_MS).times(1)).send(anyString(), anyString(), anyString(), anyMap());
        verify(expoPushClient, times(1)).send(any());
    }

    @Test
    void publishingASurveyForAlumniTellsTheApprovedAlumniOnly() {
        String alumn = uniqueAddress("alumn");
        approvedAlumn(alumn);
        String applicant = uniqueAddress("applicant");
        userWithDevice(applicant);

        AdminSurveyResponse draft = adminSurveyService.create(survey(SurveyStatus.DRAFT));
        verify(mailService, after(QUIET_PERIOD_MS).never()).send(anyString(), anyString(), anyString(), anyMap());

        adminSurveyService.updateAvailability(
                draft.id(),
                new SurveyAvailabilityRequest(SurveyStatus.ACTIVE, Instant.now().plus(7, ChronoUnit.DAYS)));

        verify(mailService, timeout(SEND_TIMEOUT_MS))
                .send(eq(alumn), eq("Nowa ankieta: Plany na 2027"), eq("survey-published"), anyMap());
        verify(mailService, after(QUIET_PERIOD_MS).never()).send(eq(applicant), anyString(), anyString(), anyMap());
    }

    @Test
    void aSurveyPublishedStraightAwayIsAnnouncedToo() {
        String alumn = uniqueAddress("alumn");
        approvedAlumn(alumn);

        adminSurveyService.create(survey(SurveyStatus.ACTIVE));

        verify(mailService, timeout(SEND_TIMEOUT_MS)).send(eq(alumn), anyString(), eq("survey-published"), anyMap());
        verify(expoPushClient, never()).send(any());
    }

    @Test
    void aSurveyNoLongerOpenWhenTheAnnouncementRunsIsNotAnnouncedAndStaysUnclaimed() {
        String alumn = uniqueAddress("alumn");
        approvedAlumn(alumn);
        AdminSurveyResponse draft = adminSurveyService.create(survey(SurveyStatus.DRAFT));

        // As if it had been opened and closed again before the announcement got to it.
        surveyNotifier.onSurveyActivated(new SurveyActivatedEvent(draft.id()));

        verify(mailService, after(QUIET_PERIOD_MS).never()).send(anyString(), anyString(), anyString(), anyMap());
        assertThat(surveyRepository.findById(draft.id()).orElseThrow().getNotifiedAt())
                .isNull();
    }

    @Test
    void aFailedAnnouncementIsTriedAgainWhenTheSurveyReopens() {
        String alumn = uniqueAddress("alumn");
        approvedAlumn(alumn);
        when(mailService.send(eq(alumn), anyString(), anyString(), anyMap()))
                .thenThrow(new IllegalStateException("SMTP down"))
                .thenReturn(true);

        AdminSurveyResponse published = adminSurveyService.create(survey(SurveyStatus.ACTIVE));
        verify(mailService, timeout(SEND_TIMEOUT_MS)).send(eq(alumn), anyString(), anyString(), anyMap());
        await(() -> surveyRepository.findById(published.id()).orElseThrow().getNotifiedAt() == null);

        Instant deadline = Instant.now().plus(3, ChronoUnit.DAYS);
        adminSurveyService.updateAvailability(
                published.id(), new SurveyAvailabilityRequest(SurveyStatus.CLOSED, deadline));
        adminSurveyService.updateAvailability(
                published.id(), new SurveyAvailabilityRequest(SurveyStatus.ACTIVE, deadline));

        verify(mailService, timeout(SEND_TIMEOUT_MS).times(2))
                .send(eq(alumn), anyString(), eq("survey-published"), anyMap());
        await(() -> surveyRepository.findById(published.id()).orElseThrow().getNotifiedAt() != null);
    }

    private static void await(java.util.function.BooleanSupplier condition) {
        long deadline = System.currentTimeMillis() + SEND_TIMEOUT_MS;
        while (!condition.getAsBoolean()) {
            assertThat(System.currentTimeMillis()).as("condition met in time").isLessThan(deadline);
            try {
                Thread.sleep(50);
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(ex);
            }
        }
    }

    private CreateSurveyRequest survey(SurveyStatus status) {
        return new CreateSurveyRequest(
                "Plany na 2027",
                null,
                Instant.now().plus(7, ChronoUnit.DAYS),
                status,
                SurveyAudience.VERIFIED_ALUMNI,
                List.of(new SurveyQuestionRequest("Co dalej?", QuestionType.TEXT, List.of(), List.of())));
    }

    private UUID addSurvey(Event event) {
        transactionTemplate.executeWithoutResult(
                transaction -> eventSurveyService.sync(event, new EventFeedbackSurveyRequest(RATING), null));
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

    /** Ends the event behind the survey's back, as the clock would; the scheduler is what notices. */
    private void endNow(Event event) {
        Event stored = eventRepository.findById(event.getId()).orElseThrow();
        stored.setStartsAt(Instant.now().minus(2, ChronoUnit.HOURS));
        stored.setEndsAt(Instant.now().minus(1, ChronoUnit.MINUTES));
        eventRepository.save(stored);
    }

    private User saveUser(String email) {
        User user = new User();
        user.setKeycloakId(UUID.randomUUID().toString());
        user.setEmail(email);
        return userRepository.save(user);
    }

    private User userWithDevice(String email) {
        User saved = saveUser(email);
        deviceTokenRepository.save(DeviceToken.builder()
                .user(saved)
                .token("ExponentPushToken[" + UUID.randomUUID() + "]")
                .platform(DevicePlatform.ANDROID)
                .build());
        return saved;
    }

    private void approvedAlumn(String email) {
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
