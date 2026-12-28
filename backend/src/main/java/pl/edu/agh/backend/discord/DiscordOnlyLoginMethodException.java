package pl.edu.agh.backend.discord;

public class DiscordOnlyLoginMethodException extends RuntimeException {

    public DiscordOnlyLoginMethodException() {
        super("Discord is the only way to sign in to this account; set a password before unlinking it");
    }
}
