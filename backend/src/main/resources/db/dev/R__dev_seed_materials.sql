-- Dev seed: materials of every type, so the materials list, its search and its audience rules have something to
-- show. Links only (no uploaded files): local storage may be unconfigured. The file name sorts after
-- R__dev_seed_events, whose events some materials link to.
--
-- Who sees what, as a non-alumn / as an alumn:
--   * linked to the public AI workshop (…201)       — both
--   * linked to the alumni-only networking (…202)   — alumni only, whatever the material's own audience says
--   * linked to last week's webinar (…213, public)  — both
--   * not linked, PUBLIC                            — both
--   * not linked, ALL_ALUMNI                        — alumni only

INSERT INTO materials (id, title, description, type, url, event_id, audience, created_at, updated_at)
VALUES
    ('33333333-3333-4333-8333-000000000001',
     'Nagranie: Warsztat AI',
     'Pełne nagranie warsztatu z wprowadzenia do AI, z sesją pytań na końcu.',
     'RECORDING',
     'https://www.youtube.com/watch?v=aircAruvnKk',
     '22222222-2222-2222-2222-222222222201',
     'PUBLIC',
     now() - interval '2 days', now() - interval '2 days'),
    ('33333333-3333-4333-8333-000000000002',
     'Slajdy: Warsztat AI',
     'Prezentacja prowadzącego warsztat.',
     'PRESENTATION',
     'https://docs.google.com/presentation/d/1seed-ai-workshop/view',
     '22222222-2222-2222-2222-222222222201',
     'PUBLIC',
     now() - interval '2 days', now() - interval '2 days'),
    ('33333333-3333-4333-8333-000000000003',
     'Lista uczestników networkingu',
     'Kontakty osób, które zgodziły się je udostępnić. Tylko dla alumnów, jak samo wydarzenie.',
     'OTHER',
     'https://docs.google.com/spreadsheets/d/1seed-networking/view',
     '22222222-2222-2222-2222-222222222202',
     -- Ignored while the material is linked: the alumni-only event decides.
     'PUBLIC',
     now() - interval '5 days', now() - interval '5 days'),
    ('33333333-3333-4333-8333-000000000004',
     'Nagranie: Webinar - podsumowanie roku',
     'Zapis webinaru z podsumowaniem roku w Klubie.',
     'RECORDING',
     'https://www.youtube.com/watch?v=jNQXAC9IVRw',
     '22222222-2222-2222-2222-222222222213',
     'PUBLIC',
     now() - interval '6 days', now() - interval '6 days'),
    ('33333333-3333-4333-8333-000000000005',
     'Przewodnik po Klubie Alumnów',
     'Jak działa Klub: wydarzenia, grupy tematyczne, mentoring. Dla każdego, kto rozważa dołączenie.',
     'PRESENTATION',
     'https://docs.google.com/document/d/1seed-club-guide/view',
     NULL,
     'PUBLIC',
     now() - interval '40 days', now() - interval '40 days'),
    ('33333333-3333-4333-8333-000000000006',
     'Raport: kariery absolwentów WI 2026',
     'Wyniki ankiety o ścieżkach kariery absolwentów. Tylko dla alumnów.',
     'OTHER',
     'https://docs.google.com/document/d/1seed-careers-report/view',
     NULL,
     'ALL_ALUMNI',
     now() - interval '15 days', now() - interval '15 days'),
    ('33333333-3333-4333-8333-000000000007',
     'Nagranie: Q&A z zarządem klubu (poprzednia edycja)',
     NULL,
     'RECORDING',
     'https://www.youtube.com/watch?v=8aGhZQkoFbQ',
     NULL,
     'ALL_ALUMNI',
     now() - interval '60 days', now() - interval '60 days')
ON CONFLICT (id) DO UPDATE SET
    title       = EXCLUDED.title,
    description = EXCLUDED.description,
    type        = EXCLUDED.type,
    url         = EXCLUDED.url,
    event_id    = EXCLUDED.event_id,
    audience    = EXCLUDED.audience;
