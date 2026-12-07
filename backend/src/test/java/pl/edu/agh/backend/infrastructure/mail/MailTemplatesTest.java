package pl.edu.agh.backend.infrastructure.mail;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Renders the real templates, so a typo in a variable or a fragment fails here rather than in production. */
class MailTemplatesTest {

    private final MailService mail = new MailService(null, null, MailConfig.templateEngine(), "https://pkka.me");

    private static Map<String, Object> event(String location) {
        Map<String, Object> variables = new HashMap<>();
        variables.put("title", "Warsztaty");
        variables.put("slug", "warsztaty");
        variables.put("startsAt", "1 grudnia 2030 o 18:00");
        variables.put("location", location);
        return variables;
    }

    @Test
    void registrationPromoted_linksToTheEventAndNamesThePlace() {
        String html = mail.render("registration-promoted.html", "Zwolniło się miejsce: Warsztaty", event("D17"));
        String text = mail.render("registration-promoted.txt", "Zwolniło się miejsce: Warsztaty", event("D17"));

        assertThat(html)
                .contains("Warsztaty", "1 grudnia 2030 o 18:00", "D17")
                .contains("href=\"https://pkka.me/events/warsztaty\"")
                .contains("Klub Alumnów WI AGH");
        assertThat(text)
                .contains("Wydarzenie: Warsztaty", "Termin: 1 grudnia 2030 o 18:00", "Miejsce: D17")
                .contains("https://pkka.me/events/warsztaty")
                .contains("Odpowiedz na tę wiadomość");
    }

    @Test
    void eventAnnouncement_linksWithTheEmailSource() {
        String html = mail.render("event-announcement.html", "Nowe wydarzenie: Warsztaty", event("D17"));
        String text = mail.render("event-announcement.txt", "Nowe wydarzenie: Warsztaty", event("D17"));

        assertThat(html)
                .contains("Warsztaty", "1 grudnia 2030 o 18:00", "D17")
                .contains("href=\"https://pkka.me/events/warsztaty?ref=email\"");
        assertThat(text).contains("Wydarzenie: Warsztaty", "https://pkka.me/events/warsztaty?ref=email");
    }

    @Test
    void postPublished_linksToThePost() {
        Map<String, Object> post = Map.of("title", "Zjazd absolwentów", "slug", "zjazd-absolwentow");
        String html = mail.render("post-published.html", "Nowy wpis: Zjazd absolwentów", post);
        String text = mail.render("post-published.txt", "Nowy wpis: Zjazd absolwentów", post);

        assertThat(html)
                .contains("Zjazd absolwentów")
                .contains("href=\"https://pkka.me/announcements/zjazd-absolwentow\"")
                .contains("Klub Alumnów WI AGH");
        assertThat(text)
                .contains("Zjazd absolwentów", "https://pkka.me/announcements/zjazd-absolwentow")
                .contains("Odpowiedz na tę wiadomość");
    }

    @Test
    void eventReminder_linksToTheEventWithoutASource() {
        String html = mail.render("event-reminder.html", "Przypomnienie: Warsztaty", event("D17"));
        String text = mail.render("event-reminder.txt", "Przypomnienie: Warsztaty", event("D17"));

        assertThat(html)
                .contains("Warsztaty", "1 grudnia 2030 o 18:00", "na które masz zapis")
                .contains("href=\"https://pkka.me/events/warsztaty\"");
        assertThat(text).contains("Termin: 1 grudnia 2030 o 18:00", "https://pkka.me/events/warsztaty\n");
    }

    @Test
    void eventChanged_listsEveryChange() {
        Map<String, Object> variables = event("D17");
        variables.put("changes", List.of("Termin: A -> B", "Miejsce: C -> D"));

        String html = mail.render("event-changed.html", "Zmiana w wydarzeniu: Warsztaty", variables);
        String text = mail.render("event-changed.txt", "Zmiana w wydarzeniu: Warsztaty", variables);

        assertThat(html).contains("<li", "Termin: A -&gt; B", "Miejsce: C -&gt; D", "https://pkka.me/events/warsztaty");
        assertThat(text).contains("- Termin: A -> B", "- Miejsce: C -> D", "https://pkka.me/events/warsztaty");
    }

    @Test
    void eventCancelled_namesTheEventAndItsDate() {
        String html = mail.render("event-cancelled.html", "Wydarzenie odwołane: Warsztaty", event(null));
        String text = mail.render("event-cancelled.txt", "Wydarzenie odwołane: Warsztaty", event(null));

        assertThat(html).contains("Warsztaty", "1 grudnia 2030 o 18:00", "zostało odwołane");
        assertThat(text).contains("„Warsztaty”", "1 grudnia 2030 o 18:00", "https://pkka.me/events");
    }

    @Test
    void eventMessage_keepsTheAdminsTextButEscapesIt() {
        Map<String, Object> variables = event(null);
        variables.put("message", "Sala 2.41.\n<script>alert(1)</script>");
        variables.put("messageLines", List.of("Sala 2.41.", "<script>alert(1)</script>"));

        String html = mail.render("event-message.html", "Zmiana sali", variables);
        String text = mail.render("event-message.txt", "Zmiana sali", variables);

        assertThat(html)
                .contains("Zmiana sali", "Sala 2.41.<br/>&lt;script&gt;alert(1)&lt;/script&gt;")
                .doesNotContain("<script>", "pre-line");
        assertThat(text).contains("Zmiana sali", "Sala 2.41.\n");
    }

    @Test
    void registrationPromoted_skipsThePlaceOfAnOnlineEvent() {
        String html = mail.render("registration-promoted.html", "Temat", event(null));
        String text = mail.render("registration-promoted.txt", "Temat", event(null));

        assertThat(html).doesNotContain("Miejsce");
        assertThat(text).doesNotContain("Miejsce");
    }

    @Test
    void welcome_greetsByNameWhenItIsKnown() {
        String html = mail.render("welcome.html", "Witamy w PKKA", Map.of("firstName", "Ala"));
        String text = mail.render("welcome.txt", "Witamy w PKKA", Map.of("firstName", "Ala"));

        assertThat(html).contains("Cześć Ala!", "href=\"https://pkka.me/dashboard\"");
        assertThat(text).startsWith("Cześć Ala!").contains("https://pkka.me/dashboard");
    }

    @Test
    void welcome_greetsPlainlyWithoutAName() {
        String text = mail.render("welcome.txt", "Witamy w PKKA", Map.of("firstName", ""));

        assertThat(text).startsWith("Cześć!");
    }

    @Test
    void topicGroup_escapesTheAdminsReasonAndLinksToTheGroups() {
        Map<String, Object> variables = Map.of(
                "lines", List.of("Powód odrzucenia:", "<b>Za wąski</b> temat"),
                "linkPath", "/dashboard/groups",
                "linkLabel", "Przejdź do grup");

        String html = mail.render("topic-group.html", "Wniosek o grupę „AI” odrzucony", variables);
        String text = mail.render("topic-group.txt", "Wniosek o grupę „AI” odrzucony", variables);

        assertThat(html)
                .contains("&lt;b&gt;Za wąski&lt;/b&gt; temat", "href=\"https://pkka.me/dashboard/groups\"")
                .doesNotContain("<b>Za");
        assertThat(text).contains("<b>Za wąski</b> temat", "Przejdź do grup: https://pkka.me/dashboard/groups");
    }

    @Test
    void topicGroup_keepsTheLineBreaksOfAReason() {
        Map<String, Object> variables = Map.of(
                "lines", List.of("Spróbuj opisać:\n- czym się różni,\r\n\n<i>jak często</i>"),
                "linkPath", "/dashboard/groups",
                "linkLabel", "Przejdź do grup");

        String html = mail.render("topic-group.html", "Temat", variables);

        assertThat(html)
                .containsPattern(
                        "Spróbuj opisać:<br\\s*/?>- czym się różni,<br\\s*/?><br\\s*/?>&lt;i&gt;jak często&lt;/i&gt;")
                .doesNotContain("<i>");
    }

    @Test
    void applicationApproved_pointsToTheProfileEditor() {
        String html = mail.render(
                "application-approved.html", "Twój wniosek został zaakceptowany", Map.of("firstName", "Ala"));
        String text = mail.render(
                "application-approved.txt", "Twój wniosek został zaakceptowany", Map.of("firstName", "Ala"));

        assertThat(html).contains("Cześć Ala!", "href=\"https://pkka.me/dashboard/profile/edit\"");
        assertThat(text).startsWith("Cześć Ala!").contains("https://pkka.me/dashboard/profile/edit");
    }

    @Test
    void applicationRejected_showsTheEscapedReasonAndHowToApplyAgain() {
        Map<String, Object> variables = Map.of(
                "firstName", "",
                "reason", "Brak dyplomu.\n<b>skan</b>",
                "reasonLines", List.of("Brak dyplomu.", "<b>skan</b>"));

        String html = mail.render("application-rejected.html", "Twój wniosek został odrzucony", variables);
        String text = mail.render("application-rejected.txt", "Twój wniosek został odrzucony", variables);

        assertThat(html)
                .contains("Cześć!", "Brak dyplomu.<br/>&lt;b&gt;skan&lt;/b&gt;")
                .contains("href=\"https://pkka.me/dashboard/verification\"")
                .doesNotContain("<b>skan</b>");
        assertThat(text)
                .startsWith("Cześć!")
                .contains("Brak dyplomu.\n<b>skan</b>", "https://pkka.me/dashboard/verification");
    }

    @Test
    void surveyOpened_linksToTheSurveyAndSaysUntilWhen() {
        Map<String, Object> variables = event(null);
        variables.put("surveyId", "5f0c1d2e-0000-0000-0000-000000000001");
        variables.put("surveyEndsAt", "8 grudnia 2030 o 19:00");

        String html = mail.render("survey-opened.html", "Jak było? Oceń wydarzenie: Warsztaty", variables);
        String text = mail.render("survey-opened.txt", "Jak było? Oceń wydarzenie: Warsztaty", variables);

        assertThat(html)
                .contains("Jak było?", "Warsztaty", "8 grudnia 2030 o 19:00")
                .contains("href=\"https://pkka.me/dashboard/surveys/5f0c1d2e-0000-0000-0000-000000000001\"");
        assertThat(text)
                .contains("Wydarzenie: Warsztaty", "Ankieta otwarta do: 8 grudnia 2030 o 19:00")
                .contains("https://pkka.me/dashboard/surveys/5f0c1d2e-0000-0000-0000-000000000001\n");
    }

    @Test
    void surveyPublished_namesTheSurveyAndLinksToIt() {
        Map<String, Object> variables = new HashMap<>();
        variables.put("surveyId", "5f0c1d2e-0000-0000-0000-000000000002");
        variables.put("surveyTitle", "Plany na 2027");
        variables.put("surveyEndsAt", "8 grudnia 2030 o 19:00");

        String html = mail.render("survey-published.html", "Nowa ankieta: Plany na 2027", variables);
        String text = mail.render("survey-published.txt", "Nowa ankieta: Plany na 2027", variables);

        assertThat(html)
                .contains("Nowa ankieta", "Plany na 2027", "8 grudnia 2030 o 19:00")
                .contains("href=\"https://pkka.me/dashboard/surveys/5f0c1d2e-0000-0000-0000-000000000002\"");
        assertThat(text)
                .contains("Ankieta: Plany na 2027", "Otwarta do: 8 grudnia 2030 o 19:00")
                .contains("https://pkka.me/dashboard/surveys/5f0c1d2e-0000-0000-0000-000000000002\n");
    }
}
