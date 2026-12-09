package pl.edu.agh.backend.survey;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import jakarta.persistence.EntityManager;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import pl.edu.agh.backend.support.JwtTestSupport;
import pl.edu.agh.backend.support.TestSecurityConfig;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@Transactional
@Import(TestSecurityConfig.class)
class EventSurveyEndpointTest {

    private static final String ADMIN_SUBJECT = "6a6a6a6a-6666-6666-6666-666666666666";

    private static final String RATING_QUESTION = "Jak oceniasz to wydarzenie?";
    private static final String RATING = """
            {"questions":[{"content":"%s","type":"SINGLE_CHOICE","required":true,"options":[{"label":"1"},{"label":"2"},{"label":"3"},{"label":"4"},{"label":"5"}]}]}
            """.formatted(RATING_QUESTION);
    private static final String RATING_AND_TEXT = """
            {"questions":[{"content":"%s","type":"SINGLE_CHOICE","required":true,"options":[{"label":"1"},{"label":"2"},{"label":"3"},{"label":"4"},{"label":"5"}]},
                          {"content":"Co poprawić?","type":"TEXT","options":[]}]}
            """.formatted(RATING_QUESTION);

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EntityManager entityManager;

    @Test
    void theEventFormAddsASurveyThatOpensToParticipantsWhenTheEventEnds() throws Exception {
        Instant startsAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).plus(1, ChronoUnit.HOURS);
        Instant endsAt = startsAt.plus(2, ChronoUnit.HOURS);
        String created = saveEvent(null, startsAt, endsAt, RATING)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.feedbackSurvey.status").value("SCHEDULED"))
                .andExpect(jsonPath("$.feedbackSurvey.submissionCount").value(0))
                .andExpect(jsonPath("$.feedbackSurvey.questions.length()").value(1))
                .andExpect(jsonPath("$.feedbackSurvey.questions[0].options.length()")
                        .value(5))
                .andReturn()
                .getResponse()
                .getContentAsString();
        UUID eventId = UUID.fromString(JsonPath.read(created, "$.id"));
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.feedbackSurvey.id"));
        assertThat(Instant.parse(JsonPath.read(created, "$.feedbackSurvey.endsAt")))
                .isEqualTo(endsAt.plus(Duration.ofDays(7)));

        String participant = UUID.randomUUID().toString();
        mockMvc.perform(post("/api/events/{id}/registration", eventId)
                        .with(JwtTestSupport.asUser(participant))
                        .with(csrf()))
                .andExpect(status().isCreated());

        // Before the end the survey is nobody's yet.
        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asUser(participant)))
                .andExpect(jsonPath("$.content[*].id", not(hasItem(surveyId.toString()))));
        mockMvc.perform(get("/api/surveys/{id}", surveyId).with(JwtTestSupport.asUser(participant)))
                .andExpect(status().isNotFound());

        // The event is moved into the past, and its survey moves with it.
        Instant newEndsAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(1, ChronoUnit.HOURS);
        saveEvent(eventId, newEndsAt.minus(2, ChronoUnit.HOURS), newEndsAt, RATING)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.feedbackSurvey.id").value(surveyId.toString()))
                .andExpect(jsonPath("$.feedbackSurvey.status").value("ACTIVE"))
                .andExpect(jsonPath("$.feedbackSurvey.endsAt")
                        .value(newEndsAt.plus(Duration.ofDays(7)).toString()));

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asUser(participant)))
                .andExpect(jsonPath("$.content[*].id", hasItem(surveyId.toString())))
                .andExpect(jsonPath("$.content[*].event.id", hasItem(eventId.toString())));

        String survey = mockMvc.perform(get("/api/surveys/{id}", surveyId).with(JwtTestSupport.asUser(participant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions.length()").value(1))
                .andExpect(jsonPath("$.questions[0].content").value(RATING_QUESTION))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String questionId = JsonPath.read(survey, "$.questions[0].id");
        String fiveId = JsonPath.read(survey, "$.questions[0].options[4].id");

        mockMvc.perform(post("/api/surveys/{id}/submissions", surveyId)
                        .with(JwtTestSupport.asUser(participant))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"answers":[{"questionId":"%s","value":"%s"}]}
                                """.formatted(questionId, fiveId)))
                .andExpect(status().isCreated());

        // Answered, the questions can still change: the kept one keeps its answer, but the survey stays.
        String options = java.util.stream.IntStream.range(0, 5)
                .mapToObj(
                        i -> """
                        {"id":"%s","label":"%d"}""".formatted(JsonPath.read(survey, "$.questions[0].options[%d].id".formatted(i)), i + 1))
                .collect(java.util.stream.Collectors.joining(","));
        saveEvent(eventId, newEndsAt.minus(2, ChronoUnit.HOURS), newEndsAt, """
                        {"questions":[{"id":"%s","content":"%s","type":"SINGLE_CHOICE","required":true,"options":[%s]},
                                      {"content":"Co poprawić?","type":"TEXT"}]}
                        """.formatted(
                                questionId, RATING_QUESTION, options))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.feedbackSurvey.questions.length()").value(2))
                .andExpect(jsonPath("$.feedbackSurvey.submissionCount").value(1));
        mockMvc.perform(get("/api/admin/surveys/{id}/results", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(jsonPath("$.questions[0].answerCount").value(1));
        saveEvent(eventId, newEndsAt.minus(2, ChronoUnit.HOURS), newEndsAt, null)
                .andExpect(status().isConflict());
    }

    @Test
    void onlyThoseSignedUpSeeTheSurvey() throws Exception {
        Instant endsAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(1, ChronoUnit.HOURS);
        String created = saveEvent(null, endsAt.minus(2, ChronoUnit.HOURS), endsAt, RATING)
                .andReturn()
                .getResponse()
                .getContentAsString();
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.feedbackSurvey.id"));

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asVerifiedAlumnUser()))
                .andExpect(jsonPath("$.content[*].id", not(hasItem(surveyId.toString()))));
        mockMvc.perform(get("/api/surveys/{id}", surveyId).with(JwtTestSupport.asVerifiedAlumnUser()))
                .andExpect(status().isNotFound());
    }

    @Test
    void anEventAddedAfterItTookPlaceGetsTheFullWindowFromNow() throws Exception {
        Instant endsAt = Instant.now().minus(30, ChronoUnit.DAYS);
        String created = saveEvent(null, endsAt.minus(2, ChronoUnit.HOURS), endsAt, RATING)
                .andReturn()
                .getResponse()
                .getContentAsString();

        assertThat(Instant.parse(JsonPath.read(created, "$.feedbackSurvey.endsAt")))
                .isAfter(Instant.now().plus(Duration.ofDays(6)));
    }

    @Test
    void theEventFormAddsEditsAndRemovesTheSurveyWhileNobodyAnswered() throws Exception {
        Instant startsAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).plus(1, ChronoUnit.DAYS);
        Instant endsAt = startsAt.plus(2, ChronoUnit.HOURS);
        String created = saveEvent(null, startsAt, endsAt, null)
                .andExpect(jsonPath("$.feedbackSurvey").doesNotExist())
                .andReturn()
                .getResponse()
                .getContentAsString();
        UUID eventId = UUID.fromString(JsonPath.read(created, "$.id"));

        String withSurvey = saveEvent(eventId, startsAt, endsAt, RATING)
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String surveyId = JsonPath.read(withSurvey, "$.feedbackSurvey.id");

        // Saving again edits the one survey rather than adding another.
        saveEvent(eventId, startsAt, endsAt, RATING_AND_TEXT)
                .andExpect(jsonPath("$.feedbackSurvey.id").value(surveyId))
                .andExpect(jsonPath("$.feedbackSurvey.questions.length()").value(2))
                .andExpect(jsonPath("$.feedbackSurvey.questions[1].type").value("TEXT"));

        saveEvent(eventId, startsAt, endsAt, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.feedbackSurvey").doesNotExist());
        mockMvc.perform(get("/api/admin/surveys/{id}", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isNotFound());
    }

    @Test
    void theEventFormRefusesASurveyWithoutQuestionsOrWithABrokenOne() throws Exception {
        Instant startsAt = Instant.now().plus(1, ChronoUnit.DAYS);
        saveEvent(null, startsAt, startsAt.plus(1, ChronoUnit.HOURS), """
                        {"questions":[]}
                        """).andExpect(status().isBadRequest());
        saveEvent(null, startsAt, startsAt.plus(1, ChronoUnit.HOURS), """
                        {"questions":[{"content":"Ocena","type":"SINGLE_CHOICE","options":[]}]}
                        """).andExpect(status().isBadRequest());
    }

    @Test
    void theSurveyEditorKeepsTheParticipantsAsTheAudience() throws Exception {
        Instant startsAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).plus(1, ChronoUnit.DAYS);
        Instant endsAt = startsAt.plus(2, ChronoUnit.HOURS);
        String created = saveEvent(null, startsAt, endsAt, RATING)
                .andReturn()
                .getResponse()
                .getContentAsString();
        String eventId = JsonPath.read(created, "$.id");
        String surveyId = JsonPath.read(created, "$.feedbackSurvey.id");
        String surveyEndsAt = JsonPath.read(created, "$.feedbackSurvey.endsAt");

        mockMvc.perform(get("/api/admin/surveys/{id}", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(jsonPath("$.audience").value("EVENT_PARTICIPANTS"))
                .andExpect(jsonPath("$.event.id").value(eventId))
                .andExpect(jsonPath("$.event.endsAt").value(endsAt.toString()));
        mockMvc.perform(get("/api/admin/surveys").with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(jsonPath("$.content[*].event.id", hasItem(eventId)));

        mockMvc.perform(updateSurvey(surveyId, surveyEndsAt, "EVENT_PARTICIPANTS"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions.length()").value(2));
        mockMvc.perform(updateSurvey(surveyId, surveyEndsAt, "VERIFIED_ALUMNI")).andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/admin/surveys")
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"x","endsAt":"%s","audience":"EVENT_PARTICIPANTS",
                                 "questions":[{"content":"Uwagi","type":"TEXT","options":[]}]}
                                """.formatted(surveyEndsAt)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aDeletedEventTakesItsSurveyAwayFromTheParticipants() throws Exception {
        Instant startsAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).plus(1, ChronoUnit.HOURS);
        String created = saveEvent(null, startsAt, startsAt.plus(1, ChronoUnit.HOURS), RATING)
                .andReturn()
                .getResponse()
                .getContentAsString();
        UUID eventId = UUID.fromString(JsonPath.read(created, "$.id"));
        String surveyId = JsonPath.read(created, "$.feedbackSurvey.id");
        String participant = UUID.randomUUID().toString();
        mockMvc.perform(post("/api/events/{id}/registration", eventId)
                        .with(JwtTestSupport.asUser(participant))
                        .with(csrf()))
                .andExpect(status().isCreated());
        Instant endedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(1, ChronoUnit.HOURS);
        saveEvent(eventId, endedAt.minus(1, ChronoUnit.HOURS), endedAt, RATING);
        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asUser(participant)))
                .andExpect(jsonPath("$.content[*].id", hasItem(surveyId)));

        // Each request has its own persistence context in the app; here they share the test's, so the
        // registration loaded above must not outlive the event it points at.
        entityManager.flush();
        entityManager.clear();
        mockMvc.perform(delete("/api/admin/events/{id}", eventId)
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asUser(participant)))
                .andExpect(jsonPath("$.content[*].id", not(hasItem(surveyId))));
        // Nobody had answered it, so it went with the event instead of waiting for an end that never comes.
        mockMvc.perform(get("/api/admin/surveys").with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(jsonPath("$.content[*].id", not(hasItem(surveyId))));
    }

    @Test
    void anAnsweredSurveyOfADeletedEventIsClosedAndCannotBeReopened() throws Exception {
        Instant startsAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).plus(1, ChronoUnit.HOURS);
        String created = saveEvent(null, startsAt, startsAt.plus(1, ChronoUnit.HOURS), RATING)
                .andReturn()
                .getResponse()
                .getContentAsString();
        UUID eventId = UUID.fromString(JsonPath.read(created, "$.id"));
        String surveyId = JsonPath.read(created, "$.feedbackSurvey.id");
        String participant = UUID.randomUUID().toString();
        mockMvc.perform(post("/api/events/{id}/registration", eventId)
                        .with(JwtTestSupport.asUser(participant))
                        .with(csrf()))
                .andExpect(status().isCreated());
        Instant endedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(1, ChronoUnit.HOURS);
        // Saving the form replaces the unanswered questions, so their ids come from this response.
        String ended = saveEvent(eventId, endedAt.minus(1, ChronoUnit.HOURS), endedAt, RATING)
                .andExpect(jsonPath("$.feedbackSurvey.status").value("ACTIVE"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String questionId = JsonPath.read(ended, "$.feedbackSurvey.questions[0].id");
        String optionId = JsonPath.read(ended, "$.feedbackSurvey.questions[0].options[0].id");
        mockMvc.perform(post("/api/surveys/{id}/submissions", surveyId)
                        .with(JwtTestSupport.asUser(participant))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"answers":[{"questionId":"%s","value":"%s"}]}
                                """.formatted(questionId, optionId)))
                .andExpect(status().isCreated());

        entityManager.flush();
        entityManager.clear();
        mockMvc.perform(delete("/api/admin/events/{id}", eventId)
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/admin/surveys/{id}", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(jsonPath("$.status").value("CLOSED"))
                .andExpect(jsonPath("$.submissionCount").value(1));
        mockMvc.perform(put("/api/admin/surveys/{id}/availability", surveyId)
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"ACTIVE","endsAt":"%s"}
                                """.formatted(Instant.now().plus(3, ChronoUnit.DAYS))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void anEventMovedFarBackGivesItsSurveyAFullWindowAndItsNewTitle() throws Exception {
        Instant startsAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).plus(1, ChronoUnit.HOURS);
        String created = saveEvent(null, startsAt, startsAt.plus(1, ChronoUnit.HOURS), RATING)
                .andReturn()
                .getResponse()
                .getContentAsString();
        UUID eventId = UUID.fromString(JsonPath.read(created, "$.id"));
        String surveyId = JsonPath.read(created, "$.feedbackSurvey.id");

        // Ten days back: shifted along, the deadline would already be over.
        Instant endedAt = Instant.now().truncatedTo(ChronoUnit.SECONDS).minus(10, ChronoUnit.DAYS);
        Instant before = Instant.now();
        String moved = saveEvent(eventId, endedAt.minus(1, ChronoUnit.HOURS), endedAt, RATING, "Zjazd absolwentów")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.feedbackSurvey.status").value("ACTIVE"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        assertThat(Instant.parse(JsonPath.read(moved, "$.feedbackSurvey.endsAt")))
                .isAfterOrEqualTo(before.plus(Duration.ofDays(7)).truncatedTo(ChronoUnit.SECONDS));
        mockMvc.perform(get("/api/admin/surveys/{id}", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(jsonPath("$.title").value("Ocena wydarzenia: Zjazd absolwentów"));
    }

    private RequestBuilder updateSurvey(String surveyId, String endsAt, String audience) {
        return put("/api/admin/surveys/{id}", surveyId)
                .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"title":"Ocena","endsAt":"%s","audience":"%s","questions":[
                          {"content":"%s","type":"SINGLE_CHOICE","required":true,"options":[{"label":"1"},{"label":"2"},{"label":"3"},{"label":"4"},{"label":"5"}]},
                          {"content":"Co poprawić?","type":"TEXT","options":[]}
                        ]}
                        """.formatted(endsAt, audience, RATING_QUESTION));
    }

    /** Creates the event when {@code eventId} is null, updates it otherwise; a null survey means none. */
    private ResultActions saveEvent(UUID eventId, Instant startsAt, Instant endsAt, String feedbackSurvey)
            throws Exception {
        return saveEvent(eventId, startsAt, endsAt, feedbackSurvey, "Spotkanie alumnów");
    }

    private ResultActions saveEvent(UUID eventId, Instant startsAt, Instant endsAt, String feedbackSurvey, String title)
            throws Exception {
        String body = """
                {
                  "title": "%s",
                  "type": "ONLINE",
                  "startsAt": "%s",
                  "endsAt": "%s",
                  "audience": "PUBLIC",
                  "tags": [],
                  "feedbackSurvey": %s
                }
                """.formatted(title, startsAt, endsAt, feedbackSurvey);
        var request = eventId == null ? post("/api/admin/events") : put("/api/admin/events/{id}", eventId);
        return mockMvc.perform(request.with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body));
    }
}
