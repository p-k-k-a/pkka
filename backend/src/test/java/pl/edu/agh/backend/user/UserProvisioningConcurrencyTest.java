package pl.edu.agh.backend.user;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import pl.edu.agh.backend.security.Caller;
import pl.edu.agh.backend.support.TestSecurityConfig;

/** The first requests of a new user arriving together, e.g. the app firing several calls right after sign-in. */
@SpringBootTest
@Testcontainers
@Import(TestSecurityConfig.class)
class UserProvisioningConcurrencyTest {

    private static final int REQUESTS = 8;
    private static final int ROUNDS = 5;

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16");

    @Autowired
    private CallerUserService callerUserService;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void simultaneousFirstRequestsAllGetTheSameUser() throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(REQUESTS);
        try {
            for (int round = 0; round < ROUNDS; round++) {
                Caller caller = new Caller(UUID.randomUUID().toString(), Set.of("USER"));
                CyclicBarrier start = new CyclicBarrier(REQUESTS);
                List<Future<UUID>> results = new ArrayList<>();
                for (int i = 0; i < REQUESTS; i++) {
                    results.add(executor.submit(() -> {
                        start.await();
                        return callerUserService.getOrCreate(caller).getId();
                    }));
                }

                List<UUID> ids = new ArrayList<>();
                for (Future<UUID> result : results) {
                    ids.add(result.get(30, TimeUnit.SECONDS));
                }

                assertThat(ids).hasSize(REQUESTS).containsOnly(ids.getFirst());
                assertThat(jdbc.queryForObject(
                                "select count(*) from users where keycloak_id = ?", Integer.class, caller.keycloakId()))
                        .isOne();
            }
        } finally {
            executor.shutdownNow();
        }
    }
}
