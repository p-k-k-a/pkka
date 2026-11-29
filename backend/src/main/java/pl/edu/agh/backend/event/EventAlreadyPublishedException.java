package pl.edu.agh.backend.event;

public class EventAlreadyPublishedException extends RuntimeException {

    public EventAlreadyPublishedException() {
        super("A published event cannot be reverted to a draft");
    }
}
