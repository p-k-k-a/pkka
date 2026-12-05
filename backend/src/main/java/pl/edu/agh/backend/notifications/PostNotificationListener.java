package pl.edu.agh.backend.notifications;

import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionalEventListener;
import pl.edu.agh.backend.infrastructure.mail.BulkMailer;
import pl.edu.agh.backend.post.Post;
import pl.edu.agh.backend.post.PostCreatedEvent;
import pl.edu.agh.backend.post.PostRepository;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;
import pl.edu.agh.backend.user.VerifiedAlumni;

@Component
@RequiredArgsConstructor
public class PostNotificationListener {

    private final PostRepository postRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final BulkMailer bulkMailer;
    private final VerifiedAlumni verifiedAlumni;

    @Async
    @TransactionalEventListener
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void pushPublication(PostCreatedEvent created) {
        postRepository.findById(created.postId()).ifPresent(notificationService::pushPostPublished);
    }

    @Async
    @TransactionalEventListener
    public void mailPublication(PostCreatedEvent created) {
        postRepository.findById(created.postId()).ifPresent(this::mailPublication);
    }

    private void mailPublication(Post post) {
        List<User> recipients =
                switch (post.getAudience()) {
                    case PUBLIC -> userRepository.findAll();
                    case ALUMNI -> verifiedAlumni.users();
                };
        bulkMailer.sendToEach(
                recipients.stream().map(User::getEmail).toList(),
                "Nowy wpis: " + post.getTitle(),
                "post-published",
                Map.of("title", post.getTitle(), "slug", post.getSlug()));
    }
}
