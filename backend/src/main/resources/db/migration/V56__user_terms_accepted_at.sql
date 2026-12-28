-- When the user accepted AGH's information clause in Keycloak: on the registration form or, for accounts from
-- Discord and from before the clause, at their next sign-in. Read from the token at login. Deleted with the
-- account (#292), like the rest of the row.
ALTER TABLE users ADD COLUMN terms_accepted_at TIMESTAMPTZ;
