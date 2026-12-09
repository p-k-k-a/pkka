package pl.edu.agh.backend.post;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;

@Component
@Profile("dev")
@RequiredArgsConstructor
class PostDataInitializer implements ApplicationRunner {

    private final PostRepository postRepository;
    private final UserRepository userRepository;

    @Override
    public void run(ApplicationArguments args) {
        if (postRepository.count() > 0) return;

        // Someone with a name, so the posts show an author rather than a blank (seeded applicants may have none).
        User author = userRepository.findAll().stream()
                .filter(user -> user.getFirstName() != null && user.getLastName() != null)
                .findFirst()
                .orElseGet(() -> {
                    var u = new User();
                    u.setKeycloakId("00000000-0000-0000-0000-000000000001");
                    u.setFirstName("Redakcja");
                    u.setLastName("Klubu Alumna");
                    return userRepository.save(u);
                });

        postRepository.save(buildPost(author, "Witajcie na platformie AGH Alumni!", """
                ## Witajcie!

                Platforma AGH Alumni to miejsce spotkań absolwentów Wydziału Informatyki.
                Znajdziecie tu nadchodzące wydarzenia, archiwalne nagrania i możliwość \
                kontaktu z innymi alumnami.

                Zachęcamy do uzupełnienia profilu i złożenia wniosku o dołączenie do klubu.
                """));

        postRepository.save(buildPost(author, "Jak działa weryfikacja statusu alumna?", """
                ## Proces weryfikacji

                Po rejestracji konta możesz złożyć wniosek o status alumna przez zakładkę \
                *Mój profil*. Administrator wydziału weryfikuje wniosek i nadaje odpowiednią rolę.

                Status alumna daje dostęp do pełnej listy absolwentów, wydarzeń online \
                oraz materiałów archiwalnych.
                """));

        postRepository.save(buildPost(author, "Pierwsze wydarzenie Klubu Alumna — save the date", """
                ## Save the date

                Już wkrótce ogłosimy datę pierwszego spotkania Klubu Alumna Wydziału \
                Informatyki AGH. Śledźcie platformę i kanał Discord!
                """));
    }

    private Post buildPost(User author, String title, String content) {
        var post = new Post();
        post.setTitle(title);
        post.setContent(content);
        post.setAuthor(author);
        return post;
    }
}
