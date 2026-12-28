package pl.edu.agh.backend.survey;

import io.swagger.v3.oas.annotations.media.Schema;

/** Who may see and fill in a survey. */
@Schema(enumAsRef = true)
public enum SurveyAudience {
    /** Every signed-in user, verified or not. */
    ALL_USERS,
    VERIFIED_ALUMNI,
    /**
     * The people signed up for the survey's event (not the waitlist), once that event has ended. Only a
     * survey created from the event form has it.
     */
    EVENT_PARTICIPANTS,
}
