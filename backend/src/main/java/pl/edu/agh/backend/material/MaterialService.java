package pl.edu.agh.backend.material;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.storage.StorageService;

@Service
@RequiredArgsConstructor
public class MaterialService {

    private final MaterialRepository materialRepository;
    private final StorageService storageService;
    private final MaterialEventTitles eventTitles;

    @Transactional(readOnly = true)
    public Page<MaterialResponse> list(
            String q, Optional<MaterialType> type, Optional<UUID> eventId, Pageable pageable, Caller caller) {
        Specification<Material> spec = Specification.allOf(
                MaterialSpecifications.matchesQuery(q),
                MaterialSpecifications.hasType(type.orElse(null)),
                MaterialSpecifications.hasEventId(eventId.orElse(null)),
                MaterialSpecifications.visibleTo(caller));
        Page<Material> materials = materialRepository.findAll(spec, pageable);
        Map<UUID, String> titles = eventTitles.of(materials.getContent());
        return materials.map(material -> MaterialResponse.from(
                material,
                storageService.resolveDownloadUrl(material.getUrl(), material.getTitle()),
                titles.get(material.getEventId())));
    }
}
