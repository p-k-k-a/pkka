package pl.edu.agh.backend.discord;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import pl.edu.agh.backend.security.Caller;

@RestController
@RequestMapping("/api/me/discord")
@RequiredArgsConstructor
@Tag(name = "Me", description = "Current user identity and roles")
public class DiscordStatusController {

    private final DiscordStatusService discordStatusService;
    private final DiscordLinkService discordLinkService;

    @GetMapping
    @Operation(
            summary = "Whether the caller's Discord is linked and on the club's server",
            description = "Also brings the caller's Discord roles up to date, at most once a minute. To link"
                    + " Discord, send the browser to /oauth2/authorization/{registrationId}?link=discord.")
    public DiscordStatusResponse getMyDiscordStatus(Caller caller) {
        return discordStatusService.status(caller);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(
            summary = "Unlink the caller's Discord account",
            description = "Removes the link in Keycloak and the backend-managed roles of that Discord account.")
    @ApiResponse(responseCode = "204", description = "Unlinked, or nothing was linked")
    @ApiResponse(responseCode = "409", description = "Discord is the caller's only way to sign in")
    @ApiResponse(responseCode = "502", description = "Keycloak did not answer")
    public void unlinkMyDiscord(Caller caller) {
        discordLinkService.unlink(caller);
    }
}
