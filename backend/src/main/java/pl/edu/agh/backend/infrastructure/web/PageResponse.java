package pl.edu.agh.backend.infrastructure.web;

import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.media.Schema.RequiredMode;
import java.util.List;
import org.springframework.data.domain.Page;

/**
 * One page of a list, in a shape this API owns. Returning Spring's {@code Page} as is serializes {@code PageImpl}
 * with whatever fields it happens to have, which Spring Data warns is not a stable format.
 *
 * @param number zero-based index of this page
 * @param size the page size asked for
 */
public record PageResponse<T>(
        @Schema(requiredMode = RequiredMode.REQUIRED) List<T> content,
        @Schema(requiredMode = RequiredMode.REQUIRED) int number,
        @Schema(requiredMode = RequiredMode.REQUIRED) int size,
        @Schema(requiredMode = RequiredMode.REQUIRED) long totalElements,
        @Schema(requiredMode = RequiredMode.REQUIRED) int totalPages,
        @Schema(requiredMode = RequiredMode.REQUIRED) boolean first,
        @Schema(requiredMode = RequiredMode.REQUIRED) boolean last) {

    public PageResponse {
        content = List.copyOf(content);
    }

    public static <T> PageResponse<T> of(Page<T> page) {
        return new PageResponse<>(
                page.getContent(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.isFirst(),
                page.isLast());
    }
}
