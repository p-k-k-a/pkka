package pl.edu.agh.backend.infrastructure.mail;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

@Slf4j
@Component
@RequiredArgsConstructor
public class BulkMailer {

    private final MailService mailService;

    /** One mail per person, so nobody sees who else gets it. */
    public void sendToEach(Collection<String> emails, String subject, String template, Map<String, ?> variables) {
        List<String> recipients = emails.stream().filter(StringUtils::hasText).toList();
        if (recipients.isEmpty()) {
            return;
        }
        long sent = recipients.stream()
                .filter(email -> mailService.send(email, subject, template, variables))
                .count();
        if (sent < recipients.size()) {
            log.warn("'{}' mail sent to {} of {} recipients", template, sent, recipients.size());
        } else {
            log.info("'{}' mail sent to {} recipients", template, sent);
        }
    }
}
