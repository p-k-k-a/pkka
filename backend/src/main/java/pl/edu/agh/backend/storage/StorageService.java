package pl.edu.agh.backend.storage;

import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import java.net.URI;
import java.net.URISyntaxException;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.time.Clock;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.UnaryOperator;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriUtils;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadObjectResponse;
import software.amazon.awssdk.services.s3.model.ListObjectsV2Request;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.DeleteObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PutObjectPresignRequest;

/**
 * Object storage (Cloudflare R2) behind a <b>private</b> bucket. The backend never touches file bytes and
 * never exposes a permanent URL:
 *
 * <ul>
 *   <li>uploads: clients PUT straight to R2 through a short-lived presigned URL;
 *   <li>downloads: the database stores the object key, and read endpoints turn it into a presigned GET URL
 *       that stops working after about an hour. Only callers the endpoint already lets see the record get one.
 * </ul>
 *
 * <p>A signed URL is a bearer link: anyone holding it can read that one object until it expires. That is the
 * accepted trade-off for letting clients fetch files from R2 directly instead of through the backend.
 *
 * <p>Built by {@link StorageConfig}. When R2 is not configured the presigner is {@code null}: uploads fail with
 * 503 and keys cannot be resolved, but external {@code http(s)} URLs keep passing through untouched.
 */
@Slf4j
public class StorageService implements AutoCloseable {

    /**
     * Objects are private and addressed by random keys that are never reused for other bytes. {@code private}
     * keeps shared caches from storing them; the browser may reuse its copy while the URL is still the same.
     */
    static final String CACHE_CONTROL = "private, max-age=3600";

    /** How long a download URL stays valid. */
    static final Duration DOWNLOAD_URL_TTL = Duration.ofHours(1);

    /**
     * A cached download URL is only reused while at least this much of its lifetime is left, so a client never
     * receives a link that is about to die, yet the URL stays identical for ~50 minutes — which keeps image
     * caches in the apps effective (a fresh signature would change the URL on every request).
     */
    static final Duration MIN_REMAINING_VALIDITY = Duration.ofMinutes(10);

    /** A save waits for R2 at most this long per newly attached file. */
    private static final Duration LOOKUP_TIMEOUT = Duration.ofSeconds(5);

    private static final int MAX_CACHED_URLS = 5_000;

    private static final int MAX_DOWNLOAD_NAME_LENGTH = 150;

    /** Names the one database allowed to clean this bucket and its latest run; see {@link StorageCleanup}. */
    static final String CLEANUP_OWNER_KEY = ".cleanup-owner";

    /** The target of a Markdown link or image: what follows {@code ](} up to whitespace or a parenthesis. */
    private static final Pattern MARKDOWN_TARGET = Pattern.compile("(?<=\\]\\()[^\\s()]+");

    /** Set by the HTTP client itself (and forbidden to set from browser code), so not handed to callers. */
    private static final Set<String> CLIENT_MANAGED_HEADERS = Set.of("host", "content-length");

    private final S3Presigner presigner;
    private final S3Client client;
    private final String bucket;
    private final URI endpoint;
    private final Cache<String, String> downloadUrls;
    private final RestClient restClient;

    /** Without a client: nothing that has to ask the bucket works (newly attached files, the cleanup). */
    StorageService(S3Presigner presigner, String bucket, URI endpoint, Clock clock) {
        this(presigner, null, bucket, endpoint, clock);
    }

    /**
     * @param presigner {@code null} when storage is not configured
     * @param client looks up newly attached files and serves the cleanup; {@code null} when storage is not
     *     configured
     * @param endpoint S3 API origin of the bucket, e.g. {@code https://<account>.eu.r2.cloudflarestorage.com}
     */
    StorageService(S3Presigner presigner, S3Client client, String bucket, URI endpoint, Clock clock) {
        this.presigner = presigner;
        this.client = client;
        this.bucket = bucket;
        this.endpoint = endpoint;
        // An entry is dropped MIN_REMAINING_VALIDITY before its URL dies, so a cached URL is always safe to hand out.
        this.downloadUrls = Caffeine.newBuilder()
                .maximumSize(MAX_CACHED_URLS)
                .expireAfterWrite(DOWNLOAD_URL_TTL.minus(MIN_REMAINING_VALIDITY))
                .ticker(() -> clock.millis() * 1_000_000L)
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build());
        requestFactory.setReadTimeout(Duration.ofSeconds(5));
        this.restClient = RestClient.builder().requestFactory(requestFactory).build();
    }

    public boolean isConfigured() {
        return presigner != null;
    }

    public PresignedUploadResponse presignAvatar(UUID userId, String contentType, long sizeBytes) {
        UploadCategory category = UploadCategory.AVATAR;
        return presignUpload(category, category.keyPrefix() + "/" + userId, contentType, sizeBytes);
    }

    public PresignedUploadResponse presignAdminUpload(AdminUploadPurpose purpose, String contentType, long sizeBytes) {
        UploadCategory category = purpose.category();
        return presignUpload(category, category.keyPrefix(), contentType, sizeBytes);
    }

    /**
     * Whether {@code key} is an avatar this service issued for {@code userId}. Avatars live under the user's own
     * key folder, so one user cannot point their profile at someone else's file.
     */
    boolean isAvatarKeyOwnedBy(UUID userId, String key) {
        return key.startsWith(UploadCategory.AVATAR.keyPrefix() + "/" + userId + "/")
                && UploadCategory.AVATAR.isValidKey(key);
    }

    /**
     * Turns the {@code avatarKey} a user sent into what gets stored: {@code null} for blank (removes the avatar),
     * otherwise the trimmed key, which must be an avatar this service issued for {@code userId}.
     *
     * @param current what the record holds now ({@code null} for a new one); a file it already points at is
     *     kept without asking storage, so an unchanged record can be saved while storage is down or not
     *     configured
     * @throws InvalidFileException when the key is not the user's own avatar upload, or nothing was uploaded
     * @throws StorageUnavailableException when storage does not answer
     * @throws StorageNotConfiguredException for a new key while storage is not configured
     */
    public String toStoredAvatarKey(UUID userId, String input, String current) {
        if (input == null || input.isBlank()) {
            return null;
        }
        String key = input.trim();
        if (key.equals(current)) {
            return key;
        }
        requireConfigured();
        if (!isAvatarKeyOwnedBy(userId, key)) {
            throw new InvalidFileException(
                    "avatarKey must be the objectKey of an avatar uploaded through the avatar presign endpoint");
        }
        requireUploaded(key);
        return key;
    }

    /**
     * Turns a value an admin sent for a file field into what gets stored: {@code null} for blank, an external
     * {@code http(s)} URL unchanged, or an object key of {@code purpose}. A signed download URL of our own bucket
     * (what the read endpoints return, and clients echo back when an edit form is saved unchanged) is reduced to
     * its key, so an expiring link never lands in the database.
     *
     * @param current what the record holds now ({@code null} for a new one); a file it already points at is
     *     kept without asking storage, so an unchanged record can be saved while storage is down or not
     *     configured
     * @throws InvalidFileException for anything else, or a key nothing was uploaded under
     * @throws StorageNotConfiguredException for a new key while storage is not configured
     * @throws StorageUnavailableException when storage does not answer
     */
    public String toStoredReference(AdminUploadPurpose purpose, String input, String current) {
        if (input == null || input.isBlank()) {
            return null;
        }
        String value = input.trim();
        UploadCategory category = purpose.category();
        if (isHttpUrl(value)) {
            String ownKey = keyFromOwnUrl(value);
            if (ownKey == null) {
                return value;
            }
            value = ownKey;
        }
        if (!category.isValidKey(value)) {
            throw new InvalidFileException(
                    "Expected an http(s) URL or the objectKey of a file uploaded for " + purpose);
        }
        if (value.equals(current)) {
            return value;
        }
        requireConfigured();
        requireUploaded(value);
        return value;
    }

    /**
     * Turns Markdown an admin sent for a post or an event description into what gets stored. Pictures placed in the content point at
     * signed download URLs while it is being edited (that is what {@link #resolveContent} hands out); each is
     * reduced to its object key here, so an expiring link never lands in the database. Links to other sites
     * are kept as they are.
     *
     * @param pictures the kind of picture that may be placed in this text: {@code POST_IMAGE} or {@code EVENT_IMAGE}
     * @param current what the record holds now ({@code null} for a new one); a file it already points at is
     *     not looked up again, so an unchanged record can be saved while storage is down
     * @throws InvalidFileException for a picture nothing was uploaded under, or a target that would be dead on arrival: a signed URL of any other file
     *     in our bucket (it expires within the hour), or a browser-local {@code blob:} preview of a picture
     *     that was never attached
     * @throws StorageUnavailableException when storage does not answer
     */
    public String toStoredContent(AdminUploadPurpose pictures, String markdown, String current) {
        if (markdown == null) {
            return null;
        }
        Set<String> newPictures = new LinkedHashSet<>();
        String stored = replaceMarkdownTargets(markdown, target -> {
            String value = toStoredContentTarget(pictures.category(), target);
            if (pictures.category().isValidKey(value) && (current == null || !current.contains(value))) {
                newPictures.add(value);
            }
            return value;
        });
        // Like a new cover: a new picture cannot be checked, or ever shown, without storage.
        if (!newPictures.isEmpty()) {
            requireConfigured();
        }
        for (String picture : newPictures) {
            try {
                requireUploaded(picture);
            } catch (InvalidFileException ex) {
                throw new InvalidPostContentException(
                        InvalidPostContentException.Reason.POST_CONTENT_PICTURE,
                        "content: " + ex.getMessage(),
                        picture);
            }
        }
        return stored;
    }

    private String toStoredContentTarget(UploadCategory pictures, String target) {
        if (target.regionMatches(true, 0, "blob:", 0, 5)) {
            throw new InvalidPostContentException(
                    InvalidPostContentException.Reason.POST_CONTENT_PICTURE,
                    "content points at a picture that was not uploaded (a blob: URL)");
        }
        // Without storage our own bucket cannot be recognised, so the target stays as it is.
        String key = isHttpUrl(target) ? keyFromOwnUrl(target) : null;
        if (key == null) {
            return target;
        }
        if (!pictures.isValidKey(key)) {
            throw new InvalidPostContentException(
                    InvalidPostContentException.Reason.POST_CONTENT_LINK,
                    "content links to a stored file that is not one of its pictures; only pictures uploaded for "
                            + "this kind of text can be placed in it");
        }
        return key;
    }

    /**
     * What clients get to see for stored post content or an event description: every picture uploaded for it
     * (stored as its object key) becomes a presigned GET URL. Keys of other kinds of files are not signed, so
     * the text cannot be used to hand out, say, a material.
     */
    public String resolveContent(AdminUploadPurpose pictures, String markdown) {
        // Without storage there is nothing to sign, so the content stays as it is.
        if (markdown == null || !isConfigured()) {
            return markdown;
        }
        return replaceMarkdownTargets(
                markdown, target -> pictures.category().isValidKey(target) ? presignDownload(target, null) : target);
    }

    private static String replaceMarkdownTargets(String markdown, UnaryOperator<String> replacement) {
        return MARKDOWN_TARGET
                .matcher(markdown)
                .replaceAll(match -> Matcher.quoteReplacement(replacement.apply(match.group())));
    }

    /**
     * Asks R2 (HEAD, headers only) whether the file behind a key that is about to be stored was really
     * uploaded. Size and type are signed into the upload URL; checking them here as well means nothing that
     * reached the bucket another way gets attached.
     */
    void requireUploaded(String key) {
        requireClient();
        UploadCategory category = UploadCategory.ofKey(key)
                .orElseThrow(() -> new InvalidFileException("Not the objectKey of an upload: " + key));
        HeadObjectResponse object;
        try {
            object = client.headObject(HeadObjectRequest.builder()
                    .bucket(bucket)
                    .key(key)
                    .overrideConfiguration(request -> request.apiCallTimeout(LOOKUP_TIMEOUT))
                    .build());
        } catch (S3Exception ex) {
            if (ex.statusCode() == HttpStatus.NOT_FOUND.value()) {
                throw new FileNotUploadedException(key, "No file was uploaded under " + key);
            }
            throw unavailable(ex);
        } catch (SdkException ex) {
            throw unavailable(ex);
        }
        long size = object.contentLength() == null ? 0 : object.contentLength();
        if (size <= 0 || size > category.maxBytes()) {
            throw new FileNotUploadedException(key, "The size of the file uploaded under " + key + " is not allowed");
        }
        String type = object.contentType() == null ? "" : object.contentType().toLowerCase(Locale.ROOT);
        String extension = key.substring(key.lastIndexOf('.') + 1);
        if (!category.extensionFor(type).equals(Optional.of(extension))) {
            throw new FileNotUploadedException(key, "The file uploaded under " + key + " is of another type");
        }
    }

    private static StorageUnavailableException unavailable(SdkException ex) {
        log.warn("Object storage could not look up a file", ex);
        return new StorageUnavailableException(ex);
    }

    public void delete(String key) {
        if (key == null || !isConfigured() || !isKnownKey(key)) {
            return;
        }
        restClient.delete().uri(URI.create(presignDelete(key))).retrieve().toBodilessEntity();
    }

    public Optional<byte[]> download(String stored) {
        if (stored == null || !isConfigured() || !isKnownKey(stored)) {
            return Optional.empty();
        }
        return Optional.ofNullable(restClient
                .get()
                .uri(URI.create(presignDownload(stored, null)))
                .retrieve()
                .body(byte[].class));
    }

    /**
     * Deletes a file the record no longer points at once the current transaction commits (right away outside
     * one), so a rolled-back save keeps it. Meant for personal data such as a replaced avatar, which should not
     * wait for the nightly cleanup or outlive it being turned off. A failure is only logged: the file is then
     * left to the cleanup.
     */
    public void deleteAfterCommit(String key) {
        if (key == null) {
            return;
        }
        Runnable deletion = () -> {
            try {
                delete(key);
            } catch (RuntimeException ex) {
                log.warn("A file nothing points at any more was left in storage: {} ({})", key, ex.getMessage());
            }
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            deletion.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                deletion.run();
            }
        });
    }

    /** Everything in the bucket. Meant for the nightly cleanup, not for request handling. */
    List<StoredObject> listObjects() {
        requireClient();
        List<StoredObject> objects = new ArrayList<>();
        client.listObjectsV2Paginator(
                        ListObjectsV2Request.builder().bucket(bucket).build())
                .contents()
                .forEach(object -> objects.add(new StoredObject(object.key(), object.lastModified())));
        return objects;
    }

    /** The marker of the database that cleans this bucket, empty while no cleanup has claimed it. */
    Optional<String> readCleanupOwner() {
        requireClient();
        try {
            return Optional.of(client.getObjectAsBytes(GetObjectRequest.builder()
                            .bucket(bucket)
                            .key(CLEANUP_OWNER_KEY)
                            .build())
                    .asUtf8String()
                    .trim());
        } catch (NoSuchKeyException ex) {
            return Optional.empty();
        }
    }

    /** Overwrites the marker; for the database that already owns the bucket. */
    void writeCleanupOwner(String marker) {
        requireClient();
        client.putObject(cleanupOwnerRequest().build(), RequestBody.fromString(marker));
    }

    /**
     * Writes the marker only if the bucket has none yet, so two databases cannot both claim it.
     *
     * @throws IllegalStateException when a marker appeared in the meantime
     */
    void claimCleanupOwner(String marker) {
        requireClient();
        try {
            client.putObject(cleanupOwnerRequest().ifNoneMatch("*").build(), RequestBody.fromString(marker));
        } catch (S3Exception ex) {
            if (ex.statusCode() == HttpStatus.PRECONDITION_FAILED.value()) {
                throw new IllegalStateException("the bucket was claimed by someone else at the same moment", ex);
            }
            throw ex;
        }
    }

    private PutObjectRequest.Builder cleanupOwnerRequest() {
        return PutObjectRequest.builder().bucket(bucket).key(CLEANUP_OWNER_KEY).contentType("text/plain");
    }

    private void requireClient() {
        if (client == null) {
            throw new StorageNotConfiguredException();
        }
    }

    /** Whether {@code key} has the shape of a key this service issues for any kind of upload. */
    static boolean isIssuedKey(String key) {
        return isKnownKey(key);
    }

    String presignDelete(String key) {
        return presigner
                .presignDeleteObject(DeleteObjectPresignRequest.builder()
                        .signatureDuration(Duration.ofMinutes(1))
                        .deleteObjectRequest(DeleteObjectRequest.builder()
                                .bucket(bucket)
                                .key(key)
                                .build())
                        .build())
                .url()
                .toExternalForm();
    }

    /**
     * What clients get to see for a stored value: an external {@code http(s)} URL as is, an object key as a
     * presigned GET URL, {@code null} for nothing. Anything that is neither (legacy garbage) is returned as it
     * is, which is what the API did before storage existed.
     */
    public String resolveUrl(String stored) {
        return resolveUrl(stored, null);
    }

    /**
     * {@link #resolveUrl(String)} for the response an edit form is filled from. The form sends the value back
     * on save, so a key that cannot be signed right now (storage not configured) is handed out as it is rather
     * than as {@code null}: saving then fails loudly instead of silently detaching the file.
     */
    public String resolveForEditing(String stored) {
        String resolved = resolveUrl(stored);
        if (resolved != null || stored == null || stored.isBlank()) {
            return resolved;
        }
        return stored;
    }

    /**
     * Like {@link #resolveUrl(String)}, but the signed URL makes the browser save the file as
     * {@code downloadName.<extension of the key>} instead of the random {@code <uuid>.<ext>} it is stored under.
     * Meant for files people download (materials); images shown inline do not need it.
     */
    /** The object key when {@code stored} is a material file uploaded to our storage, {@code null} for a link. */
    public static String uploadedMaterialKey(String stored) {
        return stored != null && UploadCategory.MATERIAL.isValidKey(stored) ? stored : null;
    }

    public String resolveDownloadUrl(String stored, String downloadName) {
        return resolveUrl(stored, downloadName);
    }

    private String resolveUrl(String stored, String downloadName) {
        if (stored == null || stored.isBlank()) {
            return null;
        }
        if (isHttpUrl(stored) || !isKnownKey(stored)) {
            return stored;
        }
        // A key we cannot sign (storage not configured) is not worth handing out as a broken link.
        return isConfigured() ? presignDownload(stored, downloadName) : null;
    }

    private String presignDownload(String key, String downloadName) {
        String disposition = downloadName == null ? null : contentDisposition(downloadName, key);
        // The URL carries the disposition, so one object can have one cached URL per download name.
        String cacheKey = disposition == null ? key : key + '\n' + disposition;
        return downloadUrls.get(cacheKey, ignored -> signDownload(key, disposition));
    }

    private String signDownload(String key, String contentDisposition) {
        GetObjectRequest.Builder object =
                GetObjectRequest.builder().bucket(bucket).key(key);
        if (contentDisposition != null) {
            object.responseContentDisposition(contentDisposition);
        }
        return presigner
                .presignGetObject(GetObjectPresignRequest.builder()
                        .signatureDuration(DOWNLOAD_URL_TTL)
                        .getObjectRequest(object.build())
                        .build())
                .url()
                .toExternalForm();
    }

    /** {@code attachment} header with an ASCII fallback name and the full UTF-8 name (RFC 6266 / 5987). */
    static String contentDisposition(String downloadName, String key) {
        String extension = key.substring(key.lastIndexOf('.') + 1);
        String base = downloadName
                .replaceAll("[\\p{Cntrl}\\\\/:*?\"<>|]", " ")
                .replaceAll("\\s+", " ")
                .strip();
        if (base.length() > MAX_DOWNLOAD_NAME_LENGTH) {
            base = base.substring(0, MAX_DOWNLOAD_NAME_LENGTH).strip();
        }
        if (base.isEmpty()) {
            base = "download";
        }
        String fileName = base + "." + extension;
        String ascii = Normalizer.normalize(fileName, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replaceAll("[^\\x20-\\x7E]", "_");
        return "attachment; filename=\"" + ascii + "\"; filename*=UTF-8''"
                + UriUtils.encode(fileName, StandardCharsets.UTF_8);
    }

    private PresignedUploadResponse presignUpload(
            UploadCategory category, String keyPrefix, String contentType, long sizeBytes) {
        requireConfigured();
        String normalizedType = contentType.trim().toLowerCase(Locale.ROOT);
        String extension = category.extensionFor(normalizedType)
                .orElseThrow(() -> new UnsupportedFileTypeException(normalizedType));
        if (sizeBytes <= 0) {
            throw new InvalidFileException("sizeBytes must be positive");
        }
        if (sizeBytes > category.maxBytes()) {
            throw new FileTooLargeException(category.maxBytes());
        }

        String key = keyPrefix + "/" + UUID.randomUUID() + "." + extension;
        PutObjectRequest putObject = PutObjectRequest.builder()
                .bucket(bucket)
                .key(key)
                .contentType(normalizedType)
                .contentLength(sizeBytes)
                .cacheControl(CACHE_CONTROL)
                .build();
        PresignedPutObjectRequest presigned = presigner.presignPutObject(PutObjectPresignRequest.builder()
                .signatureDuration(category.uploadUrlTtl())
                .putObjectRequest(putObject)
                .build());

        return new PresignedUploadResponse(
                presigned.url().toExternalForm(), headersToSend(presigned), key, presigned.expiration());
    }

    private void requireConfigured() {
        if (!isConfigured()) {
            throw new StorageNotConfiguredException();
        }
    }

    private static boolean isKnownKey(String value) {
        return UploadCategory.ofKey(value).isPresent();
    }

    private static boolean isHttpUrl(String value) {
        String lower = value.toLowerCase(Locale.ROOT);
        return lower.startsWith("http://") || lower.startsWith("https://");
    }

    /** The object key if {@code url} points into our bucket on our S3 endpoint, otherwise {@code null}. */
    private String keyFromOwnUrl(String url) {
        if (!isConfigured()) {
            return null;
        }
        try {
            URI uri = new URI(url);
            String bucketPath = "/" + bucket + "/";
            if (uri.getHost() != null
                    && uri.getHost().equalsIgnoreCase(endpoint.getHost())
                    && uri.getPath() != null
                    && uri.getPath().startsWith(bucketPath)) {
                return uri.getPath().substring(bucketPath.length());
            }
        } catch (URISyntaxException e) {
            return null;
        }
        return null;
    }

    private static Map<String, String> headersToSend(PresignedPutObjectRequest presigned) {
        Map<String, String> headers = new LinkedHashMap<>();
        presigned.signedHeaders().forEach((name, values) -> {
            if (!CLIENT_MANAGED_HEADERS.contains(name.toLowerCase(Locale.ROOT)) && !values.isEmpty()) {
                headers.put(name, values.getFirst());
            }
        });
        return headers;
    }

    @Override
    public void close() {
        if (presigner != null) {
            presigner.close();
        }
        if (client != null) {
            client.close();
        }
    }
}
