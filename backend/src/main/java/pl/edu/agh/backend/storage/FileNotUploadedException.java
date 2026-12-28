package pl.edu.agh.backend.storage;

/**
 * A key that was to be attached, but storage holds no usable file under it: nothing was uploaded, or what was
 * is not what the key promises. Answered as 400 with reason {@code FILE_NOT_UPLOADED} and the {@code objectKey},
 * so a client can ask for that file to be picked again instead of a generic failure.
 */
public class FileNotUploadedException extends InvalidFileException {
    private final String objectKey;

    public FileNotUploadedException(String objectKey, String message) {
        super(message);
        this.objectKey = objectKey;
    }

    public String objectKey() {
        return objectKey;
    }
}
