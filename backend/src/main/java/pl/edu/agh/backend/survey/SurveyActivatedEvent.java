package pl.edu.agh.backend.survey;

import java.util.UUID;

/** A survey has just become ACTIVE, so its audience can fill it in from now on. */
public record SurveyActivatedEvent(UUID surveyId) {}
