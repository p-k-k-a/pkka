package pl.edu.agh.backend.alumni;

import java.util.Set;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import pl.edu.agh.backend.alumni.contact.ContactService;
import pl.edu.agh.backend.application.AlumnEducation;
import pl.edu.agh.backend.application.Application;
import pl.edu.agh.backend.application.ApplicationRepository;
import pl.edu.agh.backend.application.ApplicationStatus;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.storage.StorageService;
import pl.edu.agh.backend.user.CallerUserService;
import pl.edu.agh.backend.user.User;
import pl.edu.agh.backend.user.UserRepository;
import pl.edu.agh.backend.user.UserSpecifications;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AlumniService {

    /**
     * Hard ceiling on page size, independent of what the client asks for. Spring's own default cap (2000, see
     * spring.data.web.pageable.max-page-size) is far too generous for a directory that is meant to be browsed by
     * humans, so we clamp locally rather than raise that global setting (which would also affect every other
     * paginated endpoint in the app).
     */
    static final int MAX_PAGE_SIZE = 100;

    /**
     * Sort properties accepted from the client: the documented directory columns plus {@code id} (the
     * tiebreaker, harmless to request explicitly). Anything else is rejected with a 400 — an unknown
     * name would otherwise surface as a 500 from deep inside Spring Data (PropertyReferenceException),
     * and entity properties outside this list (e.g. {@code email}) would let clients order the
     * directory by fields the owner may have hidden and infer their values from the resulting order.
     */
    static final Set<String> ALLOWED_SORT_PROPERTIES =
            Set.of("lastName", "firstName", "graduationYear", "createdAt", "id");

    private final UserRepository userRepository;
    private final ApplicationRepository applicationRepository;
    private final ContactService contactService;
    private final CallerUserService callerUserService;
    private final StorageService storageService;

    public Page<AlumniListItemResponse> search(
            String query,
            Set<UUID> tagIds,
            Boolean mentor,
            Integer graduationYearFrom,
            Integer graduationYearTo,
            Boolean contact,
            Caller caller,
            Pageable pageable) {
        return findAlumni(
                        query,
                        tagIds,
                        mentor,
                        graduationYearFrom,
                        graduationYearTo,
                        false,
                        contactsOnly(contact, caller),
                        pageable)
                .map(user -> AlumniListItemResponse.from(user, avatarUrl(user)));
    }

    /** Like {@link #search}, but also finds alumni who hide their name. */
    public Page<AdminAlumniListItemResponse> searchForAdmin(
            String query,
            Set<UUID> tagIds,
            Boolean mentor,
            Integer graduationYearFrom,
            Integer graduationYearTo,
            Pageable pageable) {
        return findAlumni(
                        query,
                        tagIds,
                        mentor,
                        graduationYearFrom,
                        graduationYearTo,
                        true,
                        Specification.unrestricted(),
                        pageable)
                .map(user -> AdminAlumniListItemResponse.from(user, avatarUrl(user)));
    }

    public AlumniProfileResponse getProfile(UUID id, Caller caller) {
        User alumnus = findAlumnus(id);
        return AlumniProfileResponse.from(
                alumnus, educationOf(id), contactService.isContact(caller, id), avatarUrl(alumnus));
    }

    public AdminAlumniProfileResponse getProfileForAdmin(UUID id) {
        User alumnus = findAlumnus(id);
        return AdminAlumniProfileResponse.from(alumnus, educationOf(id), avatarUrl(alumnus));
    }

    // Map the page inside this transaction: the DTOs read user.getTags(), which is lazy.
    // Tags are not fetched in this query, because a fetch join with paging makes Hibernate page in memory.
    // @BatchSize on User.tags loads the tags for the whole page in one extra query instead.
    private Page<User> findAlumni(
            String query,
            Set<UUID> tagIds,
            Boolean mentor,
            Integer graduationYearFrom,
            Integer graduationYearTo,
            boolean includeHiddenNames,
            Specification<User> restriction,
            Pageable pageable) {
        Specification<User> spec = Specification.allOf(
                UserSpecifications.matchesQuery(query, includeHiddenNames),
                UserSpecifications.hasAnyTagId(tagIds),
                UserSpecifications.isMentor(mentor),
                UserSpecifications.graduationYearBetween(graduationYearFrom, graduationYearTo),
                // The directory only ever shows genuine (approved) alumni, never every row of `users`
                // (which also covers pending/rejected applicants and staff who merely logged in once).
                AlumniSpecifications.isApprovedAlumnus(),
                AlumniSpecifications.hasVisibleName(includeHiddenNames),
                restriction);
        return userRepository.findAll(spec, sanitizePageable(pageable));
    }

    private Specification<User> contactsOnly(Boolean contact, Caller caller) {
        if (!Boolean.TRUE.equals(contact)) {
            return Specification.unrestricted();
        }
        return callerUserService
                .findId(caller)
                .map(AlumniSpecifications::isContactOf)
                .orElse((root, query, cb) -> cb.disjunction());
    }

    private String avatarUrl(User user) {
        return storageService.resolveUrl(user.getAvatarKey());
    }

    private User findAlumnus(UUID id) {
        return userRepository.findWithTagsById(id).orElseThrow(() -> new AlumniNotFoundException(id));
    }

    private AlumnEducation educationOf(UUID id) {
        Application approvedApplication = applicationRepository
                .findFirstByApplicantIdAndStatusOrderByReviewedAtDesc(id, ApplicationStatus.APPROVED)
                // A user that never had an application approved is not a visible alumnus in this
                // directory, same invariant as the list endpoint — treat it as "not found" rather than
                // leaking a bare user row with empty education facts.
                .orElseThrow(() -> new AlumniNotFoundException(id));
        return AlumnEducation.from(approvedApplication);
    }

    private Pageable sanitizePageable(Pageable pageable) {
        for (Sort.Order order : pageable.getSort()) {
            if (!ALLOWED_SORT_PROPERTIES.contains(order.getProperty())) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Unsupported sort property: " + order.getProperty());
            }
        }
        int pageSize = Math.min(pageable.getPageSize(), MAX_PAGE_SIZE);
        return PageRequest.of(pageable.getPageNumber(), pageSize, withStableTiebreaker(pageable.getSort()));
    }

    /**
     * Appends {@code id} to the requested sort. Every sortable field here has duplicates — many alumni share a
     * graduation year, and hidden names leave {@code lastName} null — and SQL does not guarantee a stable order
     * for tied rows between one OFFSET and the next, so a client paging through the directory could otherwise
     * see the same alumnus twice and never see another.
     */
    private Sort withStableTiebreaker(Sort sort) {
        return sort.getOrderFor("id") == null ? sort.and(Sort.by("id")) : sort;
    }
}
