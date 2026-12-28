package pl.edu.agh.backend.security.controller;

import io.swagger.v3.oas.annotations.Hidden;
import java.net.URI;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import pl.edu.agh.backend.security.WebPages;

/** Someone who opens the API host in a browser lands on the web app, not on an error page. */
@Hidden
@RestController
@RequiredArgsConstructor
public class WebRedirectController {

    private final WebPages webPages;

    @GetMapping("/")
    public ResponseEntity<Void> home() {
        return redirect(webPages.home());
    }

    /** Spring Security's own sign-in page is turned off; old links to it go to the web app's. */
    @GetMapping("/login")
    public ResponseEntity<Void> login() {
        return redirect(webPages.login());
    }

    private static ResponseEntity<Void> redirect(String location) {
        return ResponseEntity.status(HttpStatus.FOUND)
                .location(URI.create(location))
                .build();
    }
}
