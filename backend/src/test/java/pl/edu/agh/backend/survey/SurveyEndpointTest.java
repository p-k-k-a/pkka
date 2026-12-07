package pl.edu.agh.backend.survey;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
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
class SurveyEndpointTest {

    private static final String ADMIN_SUBJECT = "66666666-6666-6666-6666-666666666666";
    private static final String ALUMN_SUBJECT = "77777777-7777-7777-7777-777777777777";
    private static final String OTHER_ALUMN_SUBJECT = "88888888-8888-8888-8888-888888888888";
    private static final String USER_SUBJECT = "99999999-9999-9999-9999-999999999999";

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    private static final String TWO_CHOICE_QUESTIONS = """
            {"content":"Język?","type":"SINGLE_CHOICE","options":[{"label":"Java"},{"label":"Kotlin"}]},
            {"content":"Technologie?","type":"MULTI_CHOICE","options":[{"label":"Spring"},{"label":"Quarkus"},{"label":"Go"}]}
            """;

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private SurveyRepository surveyRepository;

    @Autowired
    private SurveySubmissionRepository surveySubmissionRepository;

    @BeforeEach
    void cleanSurveys() {
        surveySubmissionRepository.deleteAll();
        surveyRepository.deleteAll();
    }

    @Test
    void adminCreatesSurveyAlumniSubmitsAndAdminReadsResults() throws Exception {
        Instant endsAt = Instant.now().plus(7, ChronoUnit.DAYS);
        String created = mockMvc.perform(post("/api/admin/surveys")
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title":"Ankieta satysfakcji",
                                  "description":"Krótka ankieta",
                                  "endsAt":"%s",
                                                                    "questions":[
                                    {"content":"Ulubiony język?","type":"SINGLE_CHOICE","options":[{"label":"Java"},{"label":"Kotlin"}]},
                                    {"content":"Uwagi","type":"TEXT","options":[]}
                                  ]
                                }
                                """.formatted(endsAt)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        UUID singleChoiceQuestionId = UUID.fromString(JsonPath.read(created, "$.questions[0].id"));
        UUID optionId = UUID.fromString(JsonPath.read(created, "$.questions[0].options[0].id"));
        UUID textQuestionId = UUID.fromString(JsonPath.read(created, "$.questions[1].id"));

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asVerifiedAlumnUser()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(surveyId.toString()));

        mockMvc.perform(post("/api/surveys/{id}/submissions", surveyId)
                        .with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "answers":[
                                    {"questionId":"%s","value":"%s"},
                                    {"questionId":"%s","value":"Super wydarzenie"}
                                  ]
                                }
                                """.formatted(singleChoiceQuestionId, optionId, textQuestionId)))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/surveys/{id}/submissions", surveyId)
                        .with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"answers":[{"questionId":"%s","value":"%s"},{"questionId":"%s","value":"x"}]}
                                """.formatted(singleChoiceQuestionId, optionId, textQuestionId)))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/admin/surveys/{id}/results", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submissionCount").value(1))
                .andExpect(jsonPath("$.questions[0].optionCounts[0].count").value(1))
                .andExpect(jsonPath("$.questions[1].textAnswers[0]").value("Super wydarzenie"));
    }

    @Test
    void rejectsSurveyWithOversizedChoiceOptionLabel() throws Exception {
        Instant endsAt = Instant.now().plus(7, ChronoUnit.DAYS);
        String oversizedLabel = "x".repeat(501);

        mockMvc.perform(post("/api/admin/surveys")
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "title":"Ankieta",
                                  "endsAt":"%s",
                                                                    "questions":[
                                    {"content":"Pytanie","type":"SINGLE_CHOICE","options":[{"label":"%s"}]}
                                  ]
                                }
                                """.formatted(endsAt, oversizedLabel)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsInvalidSurveyDefinitionsAsInvalidSurvey() throws Exception {
        Instant future = Instant.now().plus(7, ChronoUnit.DAYS);
        Instant past = Instant.now().minus(1, ChronoUnit.DAYS);

        assertInvalidSurvey(future, """
                {"content":"Uwagi","type":"TEXT","options":[{"label":"Nie powinno tu być"}]}
                """, "Text questions cannot have options");
        assertInvalidSurvey(future, """
                {"content":"Język?","type":"SINGLE_CHOICE","options":[]}
                """, "Choice questions require at least one option");
        assertInvalidSurvey(past, """
                {"content":"Uwagi","type":"TEXT","options":[]}
                """, "Active surveys must end in the future");
        assertInvalidSurvey(future, """
                {"content":"Oceń","type":"GRID","options":[{"label":"Słabo"},{"label":"Dobrze"}],"rows":[]}
                """, "Grid questions require at least one row");
        assertInvalidSurvey(future, """
                {"content":"Oceń","type":"GRID","options":[],"rows":[{"label":"Sala"}]}
                """, "Choice questions require at least one option");
        assertInvalidSurvey(future, """
                {"content":"Język?","type":"SINGLE_CHOICE","options":[{"label":"Java"}],"rows":[{"label":"Sala"}]}
                """, "Only grid questions have rows");
        assertInvalidSurvey(future, """
                {"content":"Uwagi","type":"TEXT","options":[],"rows":[{"label":"Sala"}]}
                """, "Only grid questions have rows");
    }

    private static final String GRID_QUESTION = """
            {"content":"Oceń spotkanie","type":"GRID","required":true,"options":[{"label":"Słabo"},{"label":"Dobrze"}],"rows":[{"label":"Prelegenci"},{"label":"Catering"}]}
            """;

    @Test
    void gridQuestionIsAnsweredRowByRowAndCountedPerRow() throws Exception {
        String created = createSurvey(GRID_QUESTION);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        String questionId = JsonPath.read(created, "$.questions[0].id");
        String speakers = JsonPath.read(created, "$.questions[0].rows[0].id");
        String catering = JsonPath.read(created, "$.questions[0].rows[1].id");
        String poor = JsonPath.read(created, "$.questions[0].options[0].id");
        String good = JsonPath.read(created, "$.questions[0].options[1].id");
        assertThat(JsonPath.<String>read(created, "$.questions[0].rows[1].label"))
                .isEqualTo("Catering");

        mockMvc.perform(submit(surveyId, ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"%s:%s,%s:%s"}]}
                        """.formatted(questionId, speakers, good, catering, poor)))
                .andExpect(status().isCreated());
        // The rows may come in any order.
        mockMvc.perform(submit(
                        surveyId, OTHER_ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"%s:%s,%s:%s"}]}
                        """.formatted(questionId, catering, good, speakers, good)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/admin/surveys/{id}/results", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions[0].type").value("GRID"))
                .andExpect(jsonPath("$.questions[0].rowResults[0].label").value("Prelegenci"))
                .andExpect(jsonPath("$.questions[0].rowResults[0].optionCounts[0].count")
                        .value(0))
                .andExpect(jsonPath("$.questions[0].rowResults[0].optionCounts[1].count")
                        .value(2))
                .andExpect(jsonPath("$.questions[0].rowResults[1].optionCounts[0].count")
                        .value(1))
                .andExpect(jsonPath("$.questions[0].rowResults[1].optionCounts[1].count")
                        .value(1));
    }

    @Test
    void rejectsIncompleteOrForeignGridAnswers() throws Exception {
        String created = createSurvey(GRID_QUESTION);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        String questionId = JsonPath.read(created, "$.questions[0].id");
        String speakers = JsonPath.read(created, "$.questions[0].rows[0].id");
        String catering = JsonPath.read(created, "$.questions[0].rows[1].id");
        String good = JsonPath.read(created, "$.questions[0].options[1].id");
        String stranger = UUID.randomUUID().toString();

        for (String value : new String[] {
            "%s:%s".formatted(speakers, good),
            "%s:%s,%s:%s".formatted(speakers, good, stranger, good),
            "%s:%s,%s:%s".formatted(speakers, good, catering, stranger),
            "%s:%s,%s:%s,%s:%s".formatted(speakers, good, catering, good, speakers, good),
            "%s,%s".formatted(speakers, catering)
        }) {
            mockMvc.perform(submit(surveyId, """
                            {"answers":[{"questionId":"%s","value":"%s"}]}
                            """.formatted(questionId, value)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.title").value("Invalid survey answer"));
        }
    }

    @Test
    void audienceDefaultsToVerifiedAlumniAndCanBeChanged() throws Exception {
        String created = mockMvc.perform(post("/api/admin/surveys")
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Ankieta","endsAt":"%s",                                 "questions":[{"content":"Uwagi","type":"TEXT","options":[]}]}
                                """.formatted(Instant.now().plus(7, ChronoUnit.DAYS))))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        assertThat(JsonPath.<String>read(created, "$.audience")).isEqualTo("VERIFIED_ALUMNI");

        mockMvc.perform(put("/api/admin/surveys/{id}", surveyId)
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Ankieta","endsAt":"%s","audience":"ALL_USERS",
                                 "questions":[{"content":"Uwagi","type":"TEXT","options":[]}]}
                                """.formatted(Instant.now().plus(7, ChronoUnit.DAYS))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.audience").value("ALL_USERS"));
        mockMvc.perform(get("/api/admin/surveys").with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].audience").value("ALL_USERS"));
    }

    private void assertInvalidSurvey(Instant endsAt, String question, String detail) throws Exception {
        mockMvc.perform(post("/api/admin/surveys")
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Ankieta","endsAt":"%s","questions":[%s]}
                                """.formatted(endsAt, question)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Invalid survey"))
                .andExpect(jsonPath("$.detail").value(detail));
    }

    @Test
    void anEditKeepsTheAnswersOfWhatItKeepsAndDropsTheAnswersOfWhatItRemoves() throws Exception {
        String created = createSurvey("""
                {"content":"Język?","type":"SINGLE_CHOICE","options":[{"label":"Java"},{"label":"Kotlin"}]},
                {"content":"Technologie?","type":"MULTI_CHOICE","options":[{"label":"Spring"},{"label":"Quarkus"},{"label":"Go"}]},
                {"content":"Oceń","type":"GRID","options":[{"label":"Słabo"},{"label":"Dobrze"}],"rows":[{"label":"Sala"},{"label":"Catering"}]},
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        String language = JsonPath.read(created, "$.questions[0].id");
        String java = JsonPath.read(created, "$.questions[0].options[0].id");
        String kotlin = JsonPath.read(created, "$.questions[0].options[1].id");
        String tech = JsonPath.read(created, "$.questions[1].id");
        String spring = JsonPath.read(created, "$.questions[1].options[0].id");
        String quarkus = JsonPath.read(created, "$.questions[1].options[1].id");
        String go = JsonPath.read(created, "$.questions[1].options[2].id");
        String grid = JsonPath.read(created, "$.questions[2].id");
        String poor = JsonPath.read(created, "$.questions[2].options[0].id");
        String good = JsonPath.read(created, "$.questions[2].options[1].id");
        String room = JsonPath.read(created, "$.questions[2].rows[0].id");
        String catering = JsonPath.read(created, "$.questions[2].rows[1].id");
        String notes = JsonPath.read(created, "$.questions[3].id");
        mockMvc.perform(submit(surveyId, ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"%s"},{"questionId":"%s","value":"%s,%s"},
                         {"questionId":"%s","value":"%s:%s,%s:%s"},{"questionId":"%s","value":"a"}]}
                        """.formatted(
                                language, kotlin, tech, spring, go, grid, room, good, catering, poor, notes)))
                .andExpect(status().isCreated());
        mockMvc.perform(submit(surveyId, OTHER_ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"%s"},{"questionId":"%s","value":"%s"},
                         {"questionId":"%s","value":"%s:%s,%s:%s"},{"questionId":"%s","value":"b"}]}
                        """.formatted(
                                language, java, tech, go, grid, room, poor, catering, good, notes)))
                .andExpect(status().isCreated());

        // Renames Java and drops Kotlin, drops Go, drops the catering row, removes the notes, adds a question.
        mockMvc.perform(update(surveyId, """
                        {"id":"%s","content":"Język?","type":"SINGLE_CHOICE","options":[{"id":"%s","label":"Java 21"},{"label":"Scala"}]},
                        {"id":"%s","content":"Technologie?","type":"MULTI_CHOICE","options":[{"id":"%s","label":"Spring"},{"id":"%s","label":"Quarkus"}]},
                        {"id":"%s","content":"Oceń","type":"GRID","options":[{"id":"%s","label":"Słabo"},{"id":"%s","label":"Dobrze"}],"rows":[{"id":"%s","label":"Sala"}]},
                        {"content":"Co poprawić?","type":"TEXT","options":[]}
                        """.formatted(language, java, tech, spring, quarkus, grid, poor, good, room)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions.length()").value(4))
                .andExpect(jsonPath("$.questions[0].options[0].id").value(java));

        mockMvc.perform(get("/api/admin/surveys/{id}/results", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submissionCount").value(2))
                .andExpect(jsonPath("$.questions[0].answerCount").value(1))
                .andExpect(jsonPath("$.questions[0].optionCounts[0].label").value("Java 21"))
                .andExpect(jsonPath("$.questions[0].optionCounts[0].count").value(1))
                .andExpect(jsonPath("$.questions[0].optionCounts[1].count").value(0))
                .andExpect(jsonPath("$.questions[1].answerCount").value(1))
                .andExpect(jsonPath("$.questions[1].optionCounts[0].count").value(1))
                .andExpect(jsonPath("$.questions[2].answerCount").value(2))
                .andExpect(jsonPath("$.questions[2].rowResults.length()").value(1))
                .andExpect(jsonPath("$.questions[2].rowResults[0].optionCounts[0].count")
                        .value(1))
                .andExpect(jsonPath("$.questions[2].rowResults[0].optionCounts[1].count")
                        .value(1))
                .andExpect(jsonPath("$.questions[3].content").value("Co poprawić?"))
                .andExpect(jsonPath("$.questions[3].answerCount").value(0));
    }

    @Test
    void changingAQuestionsTypeDropsItsAnswers() throws Exception {
        String created = createSurvey("""
                {"content":"Język?","type":"SINGLE_CHOICE","options":[{"label":"Java"},{"label":"Kotlin"}]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        String question = JsonPath.read(created, "$.questions[0].id");
        String java = JsonPath.read(created, "$.questions[0].options[0].id");
        String kotlin = JsonPath.read(created, "$.questions[0].options[1].id");
        mockMvc.perform(submit(surveyId, """
                        {"answers":[{"questionId":"%s","value":"%s"}]}
                        """.formatted(question, java))).andExpect(status().isCreated());

        mockMvc.perform(update(surveyId, """
                        {"id":"%s","content":"Języki?","type":"MULTI_CHOICE","options":[{"id":"%s","label":"Java"},{"id":"%s","label":"Kotlin"}]}
                        """.formatted(question, java, kotlin))).andExpect(status().isOk());

        mockMvc.perform(get("/api/admin/surveys/{id}/results", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(jsonPath("$.questions[0].answerCount").value(0))
                .andExpect(jsonPath("$.questions[0].optionCounts[0].count").value(0));
    }

    @Test
    void anEditMayOnlyNameThisSurveysQuestionsOptionsAndRows() throws Exception {
        String other = createSurvey("""
                {"content":"Język?","type":"SINGLE_CHOICE","options":[{"label":"Java"}]}
                """);
        String foreignQuestion = JsonPath.read(other, "$.questions[0].id");
        String foreignOption = JsonPath.read(other, "$.questions[0].options[0].id");
        String created = createSurvey("""
                {"content":"Framework?","type":"SINGLE_CHOICE","options":[{"label":"Spring"}]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        String question = JsonPath.read(created, "$.questions[0].id");

        for (String questions : new String[] {
            """
            {"id":"%s","content":"Język?","type":"SINGLE_CHOICE","options":[{"label":"Java"}]}
            """.formatted(foreignQuestion), """
            {"id":"%s","content":"Framework?","type":"SINGLE_CHOICE","options":[{"id":"%s","label":"Java"}]}
            """.formatted(question, foreignOption), """
            {"id":"%s","content":"A","type":"TEXT","options":[]},{"id":"%s","content":"B","type":"TEXT","options":[]}
            """.formatted(question, question)
        }) {
            mockMvc.perform(update(surveyId, questions))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.title").value("Invalid survey"));
        }
    }

    @Test
    void optionalQuestionsCanBeSkippedButASubmissionAnswersSomething() throws Exception {
        String created = createSurvey("""
                {"content":"Uwagi","type":"TEXT","required":true,"options":[]},
                {"content":"Język?","type":"SINGLE_CHOICE","options":[{"label":"Java"}]},
                {"content":"Oceń","type":"GRID","options":[{"label":"Słabo"},{"label":"Dobrze"}],"rows":[{"label":"Sala"},{"label":"Catering"}]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        String notes = JsonPath.read(created, "$.questions[0].id");
        String grid = JsonPath.read(created, "$.questions[2].id");
        String good = JsonPath.read(created, "$.questions[2].options[1].id");
        String catering = JsonPath.read(created, "$.questions[2].rows[1].id");
        assertThat(JsonPath.<Boolean>read(created, "$.questions[0].required")).isTrue();
        assertThat(JsonPath.<Boolean>read(created, "$.questions[1].required")).isFalse();

        // The required question is left out.
        mockMvc.perform(submit(surveyId, ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"%s:%s"}]}
                        """.formatted(grid, catering, good)))
                .andExpect(status().isBadRequest());
        // An optional grid may answer only some of its rows.
        mockMvc.perform(submit(surveyId, ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"Super"},{"questionId":"%s","value":"%s:%s"}]}
                        """.formatted(notes, grid, catering, good)))
                .andExpect(status().isCreated());
        mockMvc.perform(submit(surveyId, OTHER_ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"Też super"}]}
                        """.formatted(notes)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/admin/surveys/{id}/results", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(jsonPath("$.submissionCount").value(2))
                .andExpect(jsonPath("$.questions[0].answerCount").value(2))
                .andExpect(jsonPath("$.questions[1].answerCount").value(0))
                .andExpect(jsonPath("$.questions[1].required").value(false))
                .andExpect(jsonPath("$.questions[2].answerCount").value(1))
                .andExpect(jsonPath("$.questions[2].rowResults[0].optionCounts[1].count")
                        .value(0))
                .andExpect(jsonPath("$.questions[2].rowResults[1].optionCounts[1].count")
                        .value(1));

        String allOptional = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        mockMvc.perform(submit(UUID.fromString(JsonPath.read(allOptional, "$.id")), """
                        {"answers":[]}
                        """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void enforcesRoles() throws Exception {
        mockMvc.perform(get("/api/surveys")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asUser())).andExpect(status().isOk());
        mockMvc.perform(get("/api/admin/surveys").with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT)))
                .andExpect(status().isForbidden());
    }

    @Test
    void aSurveyForAllUsersReachesUnverifiedUsersToo() throws Exception {
        String forEveryone = createSurvey("ALL_USERS", """
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID forEveryoneId = UUID.fromString(JsonPath.read(forEveryone, "$.id"));
        UUID questionId = UUID.fromString(JsonPath.read(forEveryone, "$.questions[0].id"));
        createSurvey(TWO_CHOICE_QUESTIONS);

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asUser(USER_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(forEveryoneId.toString()));
        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));

        mockMvc.perform(post("/api/surveys/{id}/submissions", forEveryoneId)
                        .with(JwtTestSupport.asUser(USER_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"answers":[{"questionId":"%s","value":"Super"}]}
                                """.formatted(questionId)))
                .andExpect(status().isCreated());
    }

    @Test
    void aSurveyForVerifiedAlumniIsHiddenFromOtherUsers() throws Exception {
        String created = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        UUID questionId = UUID.fromString(JsonPath.read(created, "$.questions[0].id"));

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asUser(USER_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
        mockMvc.perform(get("/api/surveys/{id}", surveyId).with(JwtTestSupport.asUser(USER_SUBJECT)))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/surveys/{id}/submissions", surveyId)
                        .with(JwtTestSupport.asUser(USER_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"answers":[{"questionId":"%s","value":"Super"}]}
                                """.formatted(questionId)))
                .andExpect(status().isNotFound());
    }

    @Test
    void aSurveyIsPublishedWhenSaved() throws Exception {
        String created = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        assertThat(JsonPath.<String>read(created, "$.status")).isEqualTo("ACTIVE");

        mockMvc.perform(get("/api/surveys/{id}", surveyId).with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT)))
                .andExpect(status().isOk());
        mockMvc.perform(availability(surveyId, "DRAFT", Instant.now().plus(7, ChronoUnit.DAYS)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void rejectsIncompleteOrForeignAnswers() throws Exception {
        String created = createSurvey("""
                {"content":"Język?","type":"SINGLE_CHOICE","required":true,"options":[{"label":"Java"},{"label":"Kotlin"}]},
                {"content":"Framework?","type":"SINGLE_CHOICE","required":true,"options":[{"label":"Spring"},{"label":"Quarkus"}]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        UUID firstQuestionId = UUID.fromString(JsonPath.read(created, "$.questions[0].id"));
        UUID secondQuestionId = UUID.fromString(JsonPath.read(created, "$.questions[1].id"));
        UUID firstQuestionOption = UUID.fromString(JsonPath.read(created, "$.questions[0].options[0].id"));
        UUID secondQuestionOption = UUID.fromString(JsonPath.read(created, "$.questions[1].options[0].id"));

        mockMvc.perform(submit(surveyId, """
                        {"answers":[{"questionId":"%s","value":"%s"}]}
                        """.formatted(firstQuestionId, firstQuestionOption)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(submit(surveyId, """
                        {"answers":[{"questionId":"%s","value":"%s"},{"questionId":"%s","value":"%s"}]}
                        """.formatted(
                                firstQuestionId, secondQuestionOption, secondQuestionId, secondQuestionOption)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(submit(surveyId, """
                        {"answers":[{"questionId":"%s","value":"not-a-uuid"},{"questionId":"%s","value":"%s"}]}
                        """.formatted(firstQuestionId, secondQuestionId, secondQuestionOption)))
                .andExpect(status().isBadRequest());
    }

    @Test
    void aggregatesMultiChoiceAnswers() throws Exception {
        String created = createSurvey("""
                {"content":"Technologie?","type":"MULTI_CHOICE","options":[{"label":"Java"},{"label":"Kotlin"},{"label":"Go"}]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        UUID questionId = UUID.fromString(JsonPath.read(created, "$.questions[0].id"));
        String java = JsonPath.read(created, "$.questions[0].options[0].id");
        String kotlin = JsonPath.read(created, "$.questions[0].options[1].id");

        mockMvc.perform(submit(surveyId, ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"%s,%s"}]}
                        """.formatted(questionId, java, kotlin)))
                .andExpect(status().isCreated());
        mockMvc.perform(submit(surveyId, OTHER_ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"%s"}]}
                        """.formatted(questionId, java)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/admin/surveys/{id}/results", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submissionCount").value(2))
                .andExpect(jsonPath("$.questions[0].optionCounts[0].count").value(2))
                .andExpect(jsonPath("$.questions[0].optionCounts[1].count").value(1))
                .andExpect(jsonPath("$.questions[0].optionCounts[2].count").value(0));
    }

    @Test
    void aSurveyWithSubmissionsCanBeEditedButNotDeleted() throws Exception {
        String created = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        UUID questionId = UUID.fromString(JsonPath.read(created, "$.questions[0].id"));

        mockMvc.perform(submit(surveyId, """
                        {"answers":[{"questionId":"%s","value":"Super"}]}
                        """.formatted(questionId))).andExpect(status().isCreated());

        mockMvc.perform(update(surveyId, """
                        {"id":"%s","content":"Twoje uwagi","type":"TEXT","options":[]}
                        """.formatted(questionId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions[0].content").value("Twoje uwagi"))
                .andExpect(jsonPath("$.submissionCount").value(1));
        mockMvc.perform(get("/api/admin/surveys/{id}/results", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(jsonPath("$.questions[0].textAnswers[0]").value("Super"));

        mockMvc.perform(delete("/api/admin/surveys/{id}", surveyId)
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf()))
                .andExpect(status().isConflict());
    }

    @Test
    void surveyWithSubmissionsCanStillBeClosedReopenedAndRescheduled() throws Exception {
        String created = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        UUID questionId = UUID.fromString(JsonPath.read(created, "$.questions[0].id"));
        mockMvc.perform(submit(surveyId, """
                        {"answers":[{"questionId":"%s","value":"Super"}]}
                        """.formatted(questionId))).andExpect(status().isCreated());
        Instant later = Instant.now().plus(30, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);

        mockMvc.perform(availability(surveyId, "CLOSED", later))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CLOSED"))
                .andExpect(jsonPath("$.submissionCount").value(1))
                .andExpect(jsonPath("$.questions[0].id").value(questionId.toString()));
        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asVerifiedAlumnUser(OTHER_ALUMN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));

        mockMvc.perform(availability(surveyId, "ACTIVE", later))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.endsAt").value(later.toString()));
        mockMvc.perform(get("/api/admin/surveys/{id}/results", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submissionCount").value(1));
    }

    @Test
    void availabilityRefusesAnActiveSurveyThatHasEnded() throws Exception {
        String created = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        UUID questionId = UUID.fromString(JsonPath.read(created, "$.questions[0].id"));
        Instant later = Instant.now().plus(30, ChronoUnit.DAYS);

        mockMvc.perform(availability(surveyId, "ACTIVE", Instant.now().minus(1, ChronoUnit.HOURS)))
                .andExpect(status().isBadRequest());
        mockMvc.perform(availability(surveyId, "ACTIVE", later)).andExpect(status().isOk());

        mockMvc.perform(submit(surveyId, """
                        {"answers":[{"questionId":"%s","value":"Super"}]}
                        """.formatted(questionId))).andExpect(status().isCreated());
        mockMvc.perform(availability(UUID.randomUUID(), "CLOSED", later)).andExpect(status().isNotFound());
        mockMvc.perform(put("/api/admin/surveys/{id}/availability", surveyId)
                        .with(JwtTestSupport.asVerifiedAlumnUser())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status":"CLOSED","endsAt":"%s"}
                                """.formatted(later)))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminSeesHowManyPeopleAnsweredEachSurvey() throws Exception {
        String answered = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID answeredId = UUID.fromString(JsonPath.read(answered, "$.id"));
        UUID questionId = UUID.fromString(JsonPath.read(answered, "$.questions[0].id"));
        String untouched = createSurvey(TWO_CHOICE_QUESTIONS);
        String untouchedId = JsonPath.read(untouched, "$.id");
        for (String subject : new String[] {ALUMN_SUBJECT, OTHER_ALUMN_SUBJECT}) {
            mockMvc.perform(submit(answeredId, subject, """
                            {"answers":[{"questionId":"%s","value":"Super"}]}
                            """.formatted(questionId)))
                    .andExpect(status().isCreated());
        }

        mockMvc.perform(get("/api/admin/surveys").with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[?(@.id=='%s')].submissionCount".formatted(answeredId))
                        .value(2))
                .andExpect(jsonPath("$.content[?(@.id=='%s')].submissionCount".formatted(untouchedId))
                        .value(0));
        mockMvc.perform(get("/api/admin/surveys/{id}", answeredId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submissionCount").value(2));
    }

    @Test
    void adminUpdatesAndDeletesSurveyWithoutSubmissions() throws Exception {
        String created = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));

        mockMvc.perform(put("/api/admin/surveys/{id}", surveyId)
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(surveyBody("""
                                {"content":"Język?","type":"SINGLE_CHOICE","options":[{"label":"Java"}]}
                                """)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACTIVE"))
                .andExpect(jsonPath("$.questions.length()").value(1))
                .andExpect(jsonPath("$.questions[0].type").value("SINGLE_CHOICE"));

        mockMvc.perform(delete("/api/admin/surveys/{id}", surveyId)
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf()))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/admin/surveys/{id}", surveyId).with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isNotFound());
    }

    @Test
    void aSubmittedSurveyLeavesTheSubmittersListOnly() throws Exception {
        String answered = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID answeredId = UUID.fromString(JsonPath.read(answered, "$.id"));
        UUID questionId = UUID.fromString(JsonPath.read(answered, "$.questions[0].id"));
        String untouchedId = JsonPath.read(createSurvey(TWO_CHOICE_QUESTIONS), "$.id");

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
        mockMvc.perform(get("/api/surveys/{id}", answeredId).with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT)))
                .andExpect(status().isOk());

        mockMvc.perform(submit(answeredId, ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"Super"}]}
                        """.formatted(questionId)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].id").value(untouchedId))
                .andExpect(jsonPath("$.content[0].questionCount").value(2));
        mockMvc.perform(get("/api/surveys/{id}", answeredId).with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.reason").value("ALREADY_SUBMITTED"));
        mockMvc.perform(submit(answeredId, ALUMN_SUBJECT, """
                        {"answers":[{"questionId":"%s","value":"Jeszcze raz"}]}
                        """.formatted(questionId)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.reason").value("ALREADY_SUBMITTED"));

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asVerifiedAlumnUser(OTHER_ALUMN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
        mockMvc.perform(get("/api/surveys/{id}", answeredId)
                        .with(JwtTestSupport.asVerifiedAlumnUser(OTHER_ALUMN_SUBJECT)))
                .andExpect(status().isOk());
    }

    @Test
    void rejectsAnOversizedAnswer() throws Exception {
        String created = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        UUID questionId = UUID.fromString(JsonPath.read(created, "$.questions[0].id"));

        mockMvc.perform(submit(surveyId, """
                        {"answers":[{"questionId":"%s","value":"%s"}]}
                        """.formatted(questionId, "a".repeat(5001))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(submit(surveyId, """
                        {"answers":[{"questionId":"%s","value":"%s"}]}
                        """.formatted(questionId, "a".repeat(5000))))
                .andExpect(status().isCreated());
    }

    @Test
    void aClosedSurveyIsReportedAsNotActive() throws Exception {
        String created = createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        UUID surveyId = UUID.fromString(JsonPath.read(created, "$.id"));
        mockMvc.perform(availability(surveyId, "CLOSED", Instant.now().plus(7, ChronoUnit.DAYS)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/surveys/{id}", surveyId).with(JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.reason").value("NOT_ACTIVE"));
    }

    @Test
    void alumniListOmitsQuestions() throws Exception {
        createSurvey(TWO_CHOICE_QUESTIONS);
        entityManager.flush();
        entityManager.clear();

        mockMvc.perform(get("/api/surveys").with(JwtTestSupport.asVerifiedAlumnUser()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title").value("Ankieta"))
                .andExpect(jsonPath("$.content[0].status").value("ACTIVE"))
                .andExpect(jsonPath("$.content[0].questions").doesNotExist());
    }

    @Test
    void adminListShowsQuestionCountPerSurvey() throws Exception {
        createSurvey("""
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        createSurvey("""
                {"content":"Język?","type":"SINGLE_CHOICE","options":[{"label":"Java"},{"label":"Kotlin"}]},
                {"content":"Technologie?","type":"MULTI_CHOICE","options":[{"label":"Spring"},{"label":"Quarkus"}]},
                {"content":"Uwagi","type":"TEXT","options":[]}
                """);
        // the API requires at least one question, so a survey without any has to be seeded directly
        Survey withoutQuestions = new Survey();
        withoutQuestions.setTitle("Pusta ankieta");
        withoutQuestions.setEndsAt(Instant.now().plus(7, ChronoUnit.DAYS));
        withoutQuestions.setStatus(SurveyStatus.ACTIVE);
        surveyRepository.saveAndFlush(withoutQuestions);
        entityManager.clear();

        mockMvc.perform(get("/api/admin/surveys").with(JwtTestSupport.asAdmin(ADMIN_SUBJECT)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[*].questionCount", containsInAnyOrder(0, 1, 3)));
    }

    @Test
    void listEndpointsRunTheSameNumberOfStatementsRegardlessOfPageSize() throws Exception {
        RequestPostProcessor alumn = JwtTestSupport.asVerifiedAlumnUser(ALUMN_SUBJECT);
        RequestPostProcessor admin = JwtTestSupport.asAdmin(ADMIN_SUBJECT);
        statistics().setStatisticsEnabled(true);
        try {
            createSurvey(TWO_CHOICE_QUESTIONS);
            createSurvey(TWO_CHOICE_QUESTIONS);
            // warm up: the first request may lazily create the caller's user row, which is not what is measured
            statementsFor("/api/surveys", alumn);
            statementsFor("/api/admin/surveys", admin);
            long alumniWithTwoSurveys = statementsFor("/api/surveys", alumn);
            long adminWithTwoSurveys = statementsFor("/api/admin/surveys", admin);
            // guards against the equality below holding vacuously if the instrumentation stopped counting
            assertThat(alumniWithTwoSurveys).isPositive();
            assertThat(adminWithTwoSurveys).isPositive();

            for (int i = 0; i < 8; i++) {
                createSurvey(TWO_CHOICE_QUESTIONS);
            }

            // Survey.questions is not batch-fetched, so touching it per row would add statements per survey
            assertThat(statementsFor("/api/surveys", alumn)).isEqualTo(alumniWithTwoSurveys);
            assertThat(statementsFor("/api/admin/surveys", admin)).isEqualTo(adminWithTwoSurveys);
        } finally {
            statistics().setStatisticsEnabled(false);
        }
    }

    private Statistics statistics() {
        return entityManager
                .getEntityManagerFactory()
                .unwrap(SessionFactory.class)
                .getStatistics();
    }

    /** Runs the request against a cold persistence context and returns how many SQL statements it cost. */
    private long statementsFor(String url, RequestPostProcessor auth) throws Exception {
        entityManager.flush();
        entityManager.clear();
        statistics().clear();
        mockMvc.perform(get(url).with(auth)).andExpect(status().isOk());
        return statistics().getPrepareStatementCount();
    }

    private String createSurvey(String questionsJson) throws Exception {
        return createSurvey("VERIFIED_ALUMNI", questionsJson);
    }

    private String createSurvey(String audience, String questionsJson) throws Exception {
        return mockMvc.perform(post("/api/admin/surveys")
                        .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(surveyBody(audience, questionsJson)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
    }

    private static String surveyBody(String questionsJson) {
        return surveyBody("VERIFIED_ALUMNI", questionsJson);
    }

    private static String surveyBody(String audience, String questionsJson) {
        Instant endsAt = Instant.now().plus(7, ChronoUnit.DAYS);
        return """
                {"title":"Ankieta","endsAt":"%s","audience":"%s","questions":[%s]}
                """.formatted(endsAt, audience, questionsJson);
    }

    private static MockHttpServletRequestBuilder update(UUID surveyId, String questionsJson) {
        return put("/api/admin/surveys/{id}", surveyId)
                .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(surveyBody(questionsJson));
    }

    private static MockHttpServletRequestBuilder availability(UUID surveyId, String status, Instant endsAt) {
        return put("/api/admin/surveys/{id}/availability", surveyId)
                .with(JwtTestSupport.asAdmin(ADMIN_SUBJECT))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"status":"%s","endsAt":"%s"}
                        """.formatted(status, endsAt));
    }

    private static MockHttpServletRequestBuilder submit(UUID surveyId, String body) {
        return submit(surveyId, ALUMN_SUBJECT, body);
    }

    private static MockHttpServletRequestBuilder submit(UUID surveyId, String subject, String body) {
        return post("/api/surveys/{id}/submissions", surveyId)
                .with(JwtTestSupport.asVerifiedAlumnUser(subject))
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(body);
    }
}
