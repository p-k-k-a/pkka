package pl.edu.agh.backend.material;

import java.util.Collection;
import java.util.Collections;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import pl.edu.agh.backend.event.EventRepository;
import pl.edu.agh.backend.event.EventRepository.EventTitle;

/** Titles of the events materials link to, one query for any number of materials. */
@Component
@RequiredArgsConstructor
class MaterialEventTitles {

    private final EventRepository eventRepository;

    /** Keyed by event id; a deleted event, or none, is missing from the map. The map takes {@code get(null)}. */
    Map<UUID, String> of(Collection<Material> materials) {
        Set<UUID> eventIds = materials.stream()
                .map(Material::getEventId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        if (eventIds.isEmpty()) {
            return Collections.emptyMap();
        }
        return eventRepository.findTitlesByIdIn(eventIds).stream()
                .collect(Collectors.toMap(EventTitle::id, EventTitle::title));
    }
}
