package pl.edu.agh.backend.survey;

public class SurveyHasSubmissionsException extends RuntimeException {

    public SurveyHasSubmissionsException() {
        super("A survey that has been filled in cannot be deleted");
    }
}
