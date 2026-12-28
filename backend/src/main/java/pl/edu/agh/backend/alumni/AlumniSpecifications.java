package pl.edu.agh.backend.alumni;

import jakarta.persistence.criteria.Subquery;
import java.util.UUID;
import lombok.experimental.UtilityClass;
import org.springframework.data.jpa.domain.Specification;
import pl.edu.agh.backend.alumni.contact.Contact;
import pl.edu.agh.backend.application.Application;
import pl.edu.agh.backend.application.ApplicationStatus;
import pl.edu.agh.backend.user.User;

/**
 * Filters specific to what makes a {@link User} a genuine, visible member of the alumni directory —
 * as opposed to {@link pl.edu.agh.backend.user.UserSpecifications}, which covers generic profile
 * fields. Kept separate so {@code user.UserSpecifications} has no dependency on the {@code application}
 * package.
 */
@UtilityClass
class AlumniSpecifications {

    /**
     * Restricts to users who actually have an approved application — i.e. real verified alumni, not
     * every row in {@code users} (which also covers pending/rejected applicants and staff accounts
     * that only ever authenticated). Applied unconditionally by the directory, not exposed as a
     * toggleable filter.
     */
    Specification<User> isApprovedAlumnus() {
        return (root, query, cb) -> {
            Subquery<Long> approvedApplication = query.subquery(Long.class);
            var application = approvedApplication.from(Application.class);
            approvedApplication
                    .select(cb.literal(1L))
                    .where(
                            cb.equal(application.get("applicant"), root),
                            cb.equal(application.get("status"), ApplicationStatus.APPROVED));
            return cb.exists(approvedApplication);
        };
    }

    Specification<User> isContactOf(UUID ownerId) {
        return (root, query, cb) -> {
            Subquery<Long> savedContact = query.subquery(Long.class);
            var contact = savedContact.from(Contact.class);
            savedContact
                    .select(cb.literal(1L))
                    .where(cb.equal(contact.get("owner").get("id"), ownerId), cb.equal(contact.get("contact"), root));
            return cb.exists(savedContact);
        };
    }

    /**
     * Restricts to alumni who show their name. An entry nobody can identify is not useful to browse, so
     * hiding the name opts out of the directory listing entirely rather than appearing as a nameless card.
     * Admin queries ({@code includeHiddenNames}) still see everyone.
     */
    Specification<User> hasVisibleName(boolean includeHiddenNames) {
        return (root, query, cb) -> includeHiddenNames ? null : cb.isTrue(root.get("showName"));
    }
}
