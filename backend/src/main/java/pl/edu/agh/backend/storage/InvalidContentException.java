package pl.edu.agh.backend.storage;

/**
 * The Markdown of a post or an event description that cannot be stored. Answered as 400 with the {@link Reason} as {@code reason}, so clients can
 * tell the admin what to fix instead of matching the message.
 */
public class InvalidContentException extends InvalidFileException {

    public enum Reason {
        /**
         * A link to a stored file other than a picture uploaded for that text (a material, a cover, an avatar).
         * Only those pictures are signed for its readers; signing anything else would hand that file to everyone
         * who can read the post or the event.
         */
        CONTENT_LINK,
        /** A picture that never reached the storage, e.g. a {@code blob:} preview pasted from another editor. */
        CONTENT_PICTURE
    }

    private final Reason reason;
    private final String objectKey;

    public InvalidContentException(Reason reason, String message) {
        this(reason, message, null);
    }

    /** @param objectKey the picture the refusal is about, so a client can point at it; null when unknown */
    public InvalidContentException(Reason reason, String message, String objectKey) {
        super(message);
        this.reason = reason;
        this.objectKey = objectKey;
    }

    public Reason reason() {
        return reason;
    }

    public String objectKey() {
        return objectKey;
    }
}
