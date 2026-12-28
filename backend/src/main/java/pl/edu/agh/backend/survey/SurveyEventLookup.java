package pl.edu.agh.backend.survey;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import pl.edu.agh.backend.event.EventRepository;

/** The events surveys follow, loaded in one query for a whole page of surveys. */
@Component
@RequiredArgsConstructor
class SurveyEventLookup {

    private final EventRepository eventRepository;

    /** By event id; a deleted event is left out. A mutable map, so a survey without an event reads as null. */
    Map<UUID, SurveyEventResponse> eventsOf(Collection<Survey> surveys) {
        Set<UUID> eventIds = surveys.stream()
                .map(Survey::getEventId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<UUID, SurveyEventResponse> events = new HashMap<>();
        if (!eventIds.isEmpty()) {
            eventRepository
                    .findAllById(eventIds)
                    .forEach(event -> events.put(event.getId(), SurveyEventResponse.from(event)));
        }
        return events;
    }

    SurveyEventResponse eventOf(Survey survey) {
        return survey.getEventId() == null
                ? null
                : eventRepository
                        .findById(survey.getEventId())
                        .map(SurveyEventResponse::from)
                        .orElse(null);
    }
}
