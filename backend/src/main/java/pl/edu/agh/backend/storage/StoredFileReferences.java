package pl.edu.agh.backend.storage;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Every place in the database that can point at a stored file. Plain SQL on purpose: the cleanup must see
 * each row that still exists, soft-deleted events included, and not only what the entities' filters let
 * through. A new column that stores an object key has to be added here, or its files get deleted;
 * {@code StoredFileReferencesTest} fails for a new column that looks like one until it is accounted for.
 */
@Repository
@RequiredArgsConstructor
class StoredFileReferences {

    /**
     * The table.column each kind of upload ends up in. A new {@link UploadCategory} has to be given its place
     * here before its files can be told from orphans; {@code StoredFileReferencesTest} insists on it.
     */
    static final Map<UploadCategory, String> COLUMNS = Map.of(
            UploadCategory.AVATAR, "users.avatar_key",
            UploadCategory.EVENT_COVER, "events.cover_image_url",
            UploadCategory.POST_COVER, "posts.cover_image_url",
            UploadCategory.MATERIAL, "materials.url",
            UploadCategory.POST_IMAGE, "posts.content",
            UploadCategory.EVENT_IMAGE, "events.full_description");

    /** Markdown in which pictures are mentioned by their keys, by the kind of picture placed in it. */
    static final Map<UploadCategory, String> CONTENT_COLUMNS = Map.of(
            UploadCategory.POST_IMAGE, COLUMNS.get(UploadCategory.POST_IMAGE),
            UploadCategory.EVENT_IMAGE, COLUMNS.get(UploadCategory.EVENT_IMAGE));

    /** Every column holding one object key (or an external URL) per row. */
    static final List<String> KEY_COLUMNS = COLUMNS.values().stream()
            .filter(column -> !CONTENT_COLUMNS.containsValue(column))
            .sorted()
            .toList();

    private final JdbcTemplate jdbc;

    /** The values of all file columns (object keys, and external URLs nobody will mistake for one). */
    @Transactional(readOnly = true)
    public Set<String> referencedKeys() {
        Set<String> keys = new HashSet<>();
        for (String column : KEY_COLUMNS) {
            keys.addAll(jdbc.queryForList(
                    "SELECT " + columnOf(column) + " FROM " + tableOf(column) + " WHERE " + columnOf(column)
                            + " IS NOT NULL",
                    String.class));
        }
        CONTENT_COLUMNS.forEach((pictures, column) -> jdbc.query(
                "SELECT " + columnOf(column) + " FROM " + tableOf(column) + " WHERE " + columnOf(column) + " LIKE ?",
                row -> {
                    // Any mention counts, wherever it stands: inside an image, a link, raw HTML, a signed URL.
                    Matcher matcher = pictures.keyPattern().matcher(row.getString(1));
                    while (matcher.find()) {
                        keys.add(matcher.group());
                    }
                },
                "%" + pictures.keyPrefix() + "/%"));
        return keys;
    }

    /** The same question for one file, asked fresh; used right before that file is deleted. */
    @Transactional(readOnly = true)
    public boolean isReferenced(String key) {
        for (String column : KEY_COLUMNS) {
            Boolean found = jdbc.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM " + tableOf(column) + " WHERE " + columnOf(column) + " = ?)",
                    Boolean.class,
                    key);
            if (Boolean.TRUE.equals(found)) {
                return true;
            }
        }
        // Keys are made of hex digits, dashes, slashes and a dot: none of them is a LIKE wildcard.
        for (String column : CONTENT_COLUMNS.values()) {
            Boolean mentioned = jdbc.queryForObject(
                    "SELECT EXISTS (SELECT 1 FROM " + tableOf(column) + " WHERE " + columnOf(column) + " LIKE ?)",
                    Boolean.class,
                    "%" + key + "%");
            if (Boolean.TRUE.equals(mentioned)) {
                return true;
            }
        }
        return false;
    }

    private static String tableOf(String column) {
        return column.substring(0, column.indexOf('.'));
    }

    private static String columnOf(String column) {
        return column.substring(column.indexOf('.') + 1);
    }
}
