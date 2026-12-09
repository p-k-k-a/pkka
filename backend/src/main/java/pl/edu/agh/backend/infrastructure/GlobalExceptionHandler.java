package pl.edu.agh.backend.infrastructure;

import java.util.HashMap;
import java.util.Map;
import org.springframework.data.core.PropertyReferenceException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import pl.edu.agh.backend.alumni.AlumniNotFoundException;
import pl.edu.agh.backend.application.ApplicationAlreadyExistsException;
import pl.edu.agh.backend.application.ApplicationNotFoundException;
import pl.edu.agh.backend.application.InvalidApplicationStateException;
import pl.edu.agh.backend.discord.DiscordOnlyLoginMethodException;
import pl.edu.agh.backend.event.EventNotFoundException;
import pl.edu.agh.backend.event.registration.EventRegistrationConflictException;
import pl.edu.agh.backend.event.registration.EventRegistrationNotFoundException;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakRoleAssignmentException;
import pl.edu.agh.backend.infrastructure.keycloak.KeycloakUnavailableException;
import pl.edu.agh.backend.material.MaterialNotFoundException;
import pl.edu.agh.backend.notifications.DeviceTokenConflictException;
import pl.edu.agh.backend.notifications.DeviceTokenNotFoundException;
import pl.edu.agh.backend.post.PostNotFoundException;
import pl.edu.agh.backend.storage.FileNotUploadedException;
import pl.edu.agh.backend.storage.FileTooLargeException;
import pl.edu.agh.backend.storage.InvalidContentException;
import pl.edu.agh.backend.storage.InvalidFileException;
import pl.edu.agh.backend.storage.StorageNotConfiguredException;
import pl.edu.agh.backend.storage.StorageUnavailableException;
import pl.edu.agh.backend.storage.TooManyUploadsException;
import pl.edu.agh.backend.storage.UnsupportedFileTypeException;
import pl.edu.agh.backend.survey.InvalidSurveyAnswerException;
import pl.edu.agh.backend.survey.InvalidSurveyException;
import pl.edu.agh.backend.survey.SurveyAlreadySubmittedException;
import pl.edu.agh.backend.survey.SurveyHasSubmissionsException;
import pl.edu.agh.backend.survey.SurveyNotActiveException;
import pl.edu.agh.backend.survey.SurveyNotFoundException;
import pl.edu.agh.backend.ticket.TicketNotFoundException;
import pl.edu.agh.backend.topicgroup.InvalidTopicGroupRequestStateException;
import pl.edu.agh.backend.topicgroup.TopicGroupCoordinatorCannotLeaveException;
import pl.edu.agh.backend.topicgroup.TopicGroupNameTakenException;
import pl.edu.agh.backend.topicgroup.TopicGroupNotFoundException;
import pl.edu.agh.backend.topicgroup.TopicGroupRequestAlreadyOpenException;
import pl.edu.agh.backend.topicgroup.TopicGroupRequestNotFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    @ExceptionHandler(DeviceTokenConflictException.class)
    public ProblemDetail handleDeviceTokenConflict(DeviceTokenConflictException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Device token already registered");
        return problem;
    }

    @ExceptionHandler(DeviceTokenNotFoundException.class)
    public ProblemDetail handleDeviceTokenNotFound(DeviceTokenNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Device not found");
        return problem;
    }

    @ExceptionHandler(AlumniNotFoundException.class)
    public ProblemDetail handleAlumniNotFound(AlumniNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Alumni not found");
        return problem;
    }

    @ExceptionHandler(PostNotFoundException.class)
    public ProblemDetail handlePostNotFound(PostNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Post not found");
        return problem;
    }

    @ExceptionHandler(EventNotFoundException.class)
    public ProblemDetail handleEventNotFound(EventNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Event not found");
        return problem;
    }

    @ExceptionHandler(EventRegistrationNotFoundException.class)
    public ProblemDetail handleEventRegistrationNotFound(EventRegistrationNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Event registration not found");
        return problem;
    }

    @ExceptionHandler(EventRegistrationConflictException.class)
    public ProblemDetail handleEventRegistrationConflict(EventRegistrationConflictException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Event registration conflict");
        problem.setProperty("reason", ex.getReason().name());
        return problem;
    }

    @ExceptionHandler(ApplicationNotFoundException.class)
    public ProblemDetail handleApplicationNotFound(ApplicationNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Application not found");
        return problem;
    }

    @ExceptionHandler(ApplicationAlreadyExistsException.class)
    public ProblemDetail handleApplicationAlreadyExists(ApplicationAlreadyExistsException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Application already exists");
        return problem;
    }

    @ExceptionHandler(InvalidApplicationStateException.class)
    public ProblemDetail handleInvalidApplicationState(InvalidApplicationStateException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Invalid application state");
        return problem;
    }

    @ExceptionHandler(KeycloakRoleAssignmentException.class)
    public ProblemDetail handleKeycloakRoleAssignment(KeycloakRoleAssignmentException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_GATEWAY, "Failed to update user role in identity provider");
        problem.setTitle("Identity provider error");
        return problem;
    }

    @ExceptionHandler(KeycloakUnavailableException.class)
    public ProblemDetail handleKeycloakUnavailable(KeycloakUnavailableException ex) {
        ProblemDetail problem =
                ProblemDetail.forStatusAndDetail(HttpStatus.BAD_GATEWAY, "Identity provider did not answer");
        problem.setTitle("Identity provider error");
        return problem;
    }

    @ExceptionHandler(DiscordOnlyLoginMethodException.class)
    public ProblemDetail handleDiscordOnlyLoginMethod(DiscordOnlyLoginMethodException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Discord is the only login method");
        return problem;
    }

    @ExceptionHandler(SurveyNotFoundException.class)
    public ProblemDetail handleSurveyNotFound(SurveyNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Survey not found");
        return problem;
    }

    @ExceptionHandler(SurveyNotActiveException.class)
    public ProblemDetail handleSurveyNotActive(SurveyNotActiveException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Survey not active");
        problem.setProperty("reason", "NOT_ACTIVE");
        return problem;
    }

    @ExceptionHandler(SurveyAlreadySubmittedException.class)
    public ProblemDetail handleSurveyAlreadySubmitted(SurveyAlreadySubmittedException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Survey already submitted");
        problem.setProperty("reason", "ALREADY_SUBMITTED");
        return problem;
    }

    @ExceptionHandler(InvalidSurveyAnswerException.class)
    public ProblemDetail handleInvalidSurveyAnswer(InvalidSurveyAnswerException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        problem.setTitle("Invalid survey answer");
        return problem;
    }

    @ExceptionHandler(InvalidSurveyException.class)
    public ProblemDetail handleInvalidSurvey(InvalidSurveyException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        problem.setTitle("Invalid survey");
        return problem;
    }

    @ExceptionHandler(SurveyHasSubmissionsException.class)
    public ProblemDetail handleSurveyHasSubmissions(SurveyHasSubmissionsException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Survey has submissions");
        return problem;
    }

    @ExceptionHandler(TicketNotFoundException.class)
    public ProblemDetail handleTicketNotFound(TicketNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Ticket not found");
        return problem;
    }

    @ExceptionHandler(MaterialNotFoundException.class)
    public ProblemDetail handleMaterialNotFound(MaterialNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Material not found");
        return problem;
    }

    @ExceptionHandler(StorageNotConfiguredException.class)
    public ProblemDetail handleStorageNotConfigured(StorageNotConfiguredException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
        problem.setTitle("File storage not configured");
        return problem;
    }

    @ExceptionHandler(StorageUnavailableException.class)
    public ProblemDetail handleStorageUnavailable(StorageUnavailableException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, ex.getMessage());
        problem.setTitle("File storage not available");
        return problem;
    }

    @ExceptionHandler(InvalidFileException.class)
    public ProblemDetail handleInvalidFile(InvalidFileException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, ex.getMessage());
        problem.setTitle("Invalid file");
        return problem;
    }

    @ExceptionHandler(FileNotUploadedException.class)
    public ProblemDetail handleFileNotUploaded(FileNotUploadedException ex) {
        ProblemDetail problem = handleInvalidFile(ex);
        problem.setProperty("reason", "FILE_NOT_UPLOADED");
        problem.setProperty("objectKey", ex.objectKey());
        return problem;
    }

    @ExceptionHandler(InvalidContentException.class)
    public ProblemDetail handleInvalidContent(InvalidContentException ex) {
        ProblemDetail problem = handleInvalidFile(ex);
        problem.setProperty("reason", ex.reason().name());
        if (ex.objectKey() != null) {
            problem.setProperty("objectKey", ex.objectKey());
        }
        return problem;
    }

    @ExceptionHandler(UnsupportedFileTypeException.class)
    public ProblemDetail handleUnsupportedFileType(UnsupportedFileTypeException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNSUPPORTED_MEDIA_TYPE, ex.getMessage());
        problem.setTitle("Unsupported file type");
        return problem;
    }

    @ExceptionHandler(TooManyUploadsException.class)
    public ResponseEntity<ProblemDetail> handleTooManyUploads(TooManyUploadsException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, ex.getMessage());
        problem.setTitle("Too many uploads");
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                // rounded up, so a client that waits exactly this long is let through
                .header(HttpHeaders.RETRY_AFTER, Long.toString(ex.retryAfter().toSeconds() + 1))
                .body(problem);
    }

    @ExceptionHandler(FileTooLargeException.class)
    public ProblemDetail handleFileTooLarge(FileTooLargeException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONTENT_TOO_LARGE, ex.getMessage());
        problem.setTitle("File too large");
        return problem;
    }

    @ExceptionHandler(TopicGroupNotFoundException.class)
    public ProblemDetail handleTopicGroupNotFound(TopicGroupNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Topic group not found");
        return problem;
    }

    @ExceptionHandler(TopicGroupRequestNotFoundException.class)
    public ProblemDetail handleTopicGroupRequestNotFound(TopicGroupRequestNotFoundException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problem.setTitle("Topic group request not found");
        return problem;
    }

    @ExceptionHandler(TopicGroupRequestAlreadyOpenException.class)
    public ProblemDetail handleTopicGroupRequestAlreadyOpen(TopicGroupRequestAlreadyOpenException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Topic group request already open");
        return problem;
    }

    @ExceptionHandler(TopicGroupNameTakenException.class)
    public ProblemDetail handleTopicGroupNameTaken(TopicGroupNameTakenException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Topic group name taken");
        return problem;
    }

    @ExceptionHandler(InvalidTopicGroupRequestStateException.class)
    public ProblemDetail handleInvalidTopicGroupRequestState(InvalidTopicGroupRequestStateException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Invalid topic group request state");
        return problem;
    }

    @ExceptionHandler(TopicGroupCoordinatorCannotLeaveException.class)
    public ProblemDetail handleTopicGroupCoordinatorCannotLeave(TopicGroupCoordinatorCannotLeaveException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, ex.getMessage());
        problem.setTitle("Topic group coordinator cannot leave");
        return problem;
    }

    /*
     * Spring MVC's own errors (an id that is not a UUID, a wrong HTTP method, a missing parameter, an unreadable
     * body...) are answered by ResponseEntityExceptionHandler as JSON problems too, not with the Whitelabel page.
     * The two below only keep the wording this API already used.
     */

    /** A path no endpoint answers. */
    @Override
    protected ResponseEntity<Object> handleNoResourceFoundException(
            NoResourceFoundException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.NOT_FOUND, "No endpoint at /%s".formatted(ex.getResourcePath()));
        problem.setTitle("Not found");
        return handleExceptionInternal(ex, problem, headers, status, request);
    }

    /** A {@code ?sort=} naming a property the entity doesn't have — the client's mistake, not a server error. */
    @ExceptionHandler(PropertyReferenceException.class)
    public ProblemDetail handleUnknownSortProperty(PropertyReferenceException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST, "Cannot sort by unknown property '%s'".formatted(ex.getPropertyName()));
        problem.setTitle("Invalid sort");
        return problem;
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return handleExceptionInternal(ex, validationProblem(ex), headers, status, request);
    }

    static ProblemDetail validationProblem(MethodArgumentNotValidException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Request validation failed");
        problem.setTitle("Validation failed");
        Map<String, String> errors = new HashMap<>();
        for (FieldError fieldError : ex.getBindingResult().getFieldErrors()) {
            errors.put(fieldError.getField(), fieldError.getDefaultMessage());
        }
        problem.setProperty("errors", errors);
        return problem;
    }
}
