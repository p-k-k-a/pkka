package pl.edu.agh.backend.material;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.springframework.transaction.annotation.Transactional;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import pl.edu.agh.backend.event.Audience;
import pl.edu.agh.backend.event.Event;
import pl.edu.agh.backend.event.EventRepository;
import pl.edu.agh.backend.event.EventType;
import pl.edu.agh.backend.support.TestSecurityConfig;

@SpringBootTest
@Testcontainers
@Import(TestSecurityConfig.class)
class MaterialEntityTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @Autowired
    private MaterialRepository materialRepository;

    @Autowired
    private EventRepository eventRepository;

    @Autowired
    private EntityManager entityManager;

    @Test
    void storesCoreFieldsAndOptionalEventLink() {
        Material material = new Material();
        material.setTitle("Nagranie wykładu");
        material.setDescription("Opis");
        material.setType(MaterialType.RECORDING);
        material.setUrl("https://example.com/recording");

        assertThat(material.getTitle()).isEqualTo("Nagranie wykładu");
        assertThat(material.getType()).isEqualTo(MaterialType.RECORDING);
        assertThat(material.getEventId()).isNull();
    }

    @Test
    @Transactional
    void persistsAndReloadsWithLinkedEvent() {
        Event event = eventRepository.save(Event.builder()
                .title("Konferencja " + Instant.now())
                .slug("konferencja-" + UUID.randomUUID())
                .type(EventType.ONLINE)
                .startsAt(Instant.now().plusSeconds(3600))
                .endsAt(Instant.now().plusSeconds(7200))
                .audience(Audience.PUBLIC)
                .build());

        Material material = new Material();
        material.setTitle("Slajdy");
        material.setType(MaterialType.PRESENTATION);
        material.setUrl("https://example.com/slides.pdf");
        material.linkEvent(event.getId());
        var saved = materialRepository.save(material);
        entityManager.flush();
        entityManager.clear();

        Material reloaded = materialRepository.findById(saved.getId()).orElseThrow();
        assertThat(reloaded.getEventId()).isEqualTo(event.getId());
        assertThat(reloaded.getCreatedAt()).isNotNull();
        assertThat(reloaded.getUpdatedAt()).isNotNull();
    }

    @Test
    void softDeletingLinkedEventDoesNotBreakMaterialLookup() {
        // Each repository call below commits in its own transaction, mirroring production: the event is
        // soft-deleted in one request, and a later, unrelated request loads the material. The material keeps the
        // id of its event (that is how the admin list tells "event deleted" from "no event") and loads fine.
        Event event = eventRepository.save(Event.builder()
                .title("Konferencja usuwana " + Instant.now())
                .slug("konferencja-usuwana-" + UUID.randomUUID())
                .type(EventType.ONLINE)
                .startsAt(Instant.now().plusSeconds(3600))
                .endsAt(Instant.now().plusSeconds(7200))
                .audience(Audience.PUBLIC)
                .build());

        Material material = new Material();
        material.setTitle("Nagranie");
        material.setType(MaterialType.RECORDING);
        material.setUrl("https://example.com/recording.mp4");
        material.linkEvent(event.getId());
        UUID savedId = materialRepository.save(material).getId();

        eventRepository.delete(event);

        Material reloaded = materialRepository.findById(savedId).orElseThrow();
        assertThat(reloaded.getEventId()).isEqualTo(event.getId());
    }
}
