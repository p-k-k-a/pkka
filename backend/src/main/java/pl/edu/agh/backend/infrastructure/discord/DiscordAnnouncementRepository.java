package pl.edu.agh.backend.infrastructure.discord;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DiscordAnnouncementRepository extends JpaRepository<DiscordAnnouncement, UUID> {}
