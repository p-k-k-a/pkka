package pl.edu.agh.backend.material;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pl.edu.agh.backend.event.EventNotFoundException;
import pl.edu.agh.backend.event.EventRepository;
import pl.edu.agh.backend.storage.AdminUploadPurpose;
import pl.edu.agh.backend.storage.StorageService;

@Service
@RequiredArgsConstructor
public class AdminMaterialService {

    private final MaterialRepository materialRepository;
    private final EventRepository eventRepository;
    private final StorageService storageService;
    private final MaterialEventTitles eventTitles;

    @Transactional(readOnly = true)
    public Page<AdminMaterialResponse> list(
            String q, Optional<MaterialType> type, Optional<UUID> eventId, Pageable pageable) {
        Specification<Material> spec = Specification.allOf(
                MaterialSpecifications.matchesQuery(q),
                MaterialSpecifications.hasType(type.orElse(null)),
                MaterialSpecifications.hasEventId(eventId.orElse(null)));
        Page<Material> materials = materialRepository.findAll(spec, pageable);
        Map<UUID, String> titles = eventTitles.of(materials.getContent());
        return materials.map(material -> respond(material, titles));
    }

    @Transactional(readOnly = true)
    public AdminMaterialResponse get(UUID id) {
        return materialRepository.findById(id).map(this::respond).orElseThrow(MaterialNotFoundException::new);
    }

    @Transactional
    public AdminMaterialResponse create(MaterialRequest request) {
        Material material = new Material();
        apply(material, request);
        return respond(materialRepository.saveAndFlush(material));
    }

    @Transactional
    public AdminMaterialResponse update(UUID id, MaterialRequest request) {
        Material material = materialRepository.findById(id).orElseThrow(MaterialNotFoundException::new);
        apply(material, request);
        return respond(materialRepository.saveAndFlush(material));
    }

    @Transactional
    public void delete(UUID id) {
        Material material = materialRepository.findById(id).orElseThrow(MaterialNotFoundException::new);
        materialRepository.delete(material);
    }

    private void apply(Material material, MaterialRequest request) {
        material.setTitle(request.title());
        material.setDescription(request.description());
        material.setType(request.type());
        material.setUrl(
                storageService.toStoredReference(AdminUploadPurpose.MATERIAL, request.url(), material.getUrl()));
        if (!keepsDeletedEvent(material, request.eventId())) {
            material.linkEvent(resolveEventId(request.eventId()));
        }
        material.setAudience(request.audience());
    }

    private AdminMaterialResponse respond(Material material) {
        return respond(material, eventTitles.of(List.of(material)));
    }

    private AdminMaterialResponse respond(Material material, Map<UUID, String> eventTitles) {
        return AdminMaterialResponse.from(
                material,
                storageService.resolveDownloadUrl(material.getUrl(), material.getTitle()),
                eventTitles.get(material.getEventId()));
    }

    /**
     * Whether the request names the soft-deleted event the material is still linked to. The link then stays as
     * it is (and the material hidden, like the event); only choosing another event, or none, changes it.
     */
    private boolean keepsDeletedEvent(Material material, UUID requestedEventId) {
        return requestedEventId != null
                && requestedEventId.equals(material.getEventId())
                && !eventRepository.existsById(requestedEventId);
    }

    /** The id of an existing event, or null for none; a deleted or unknown event is refused. */
    private UUID resolveEventId(UUID eventId) {
        if (eventId != null && !eventRepository.existsById(eventId)) {
            throw new EventNotFoundException(eventId);
        }
        return eventId;
    }
}
