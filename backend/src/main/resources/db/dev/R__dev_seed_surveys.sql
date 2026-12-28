-- Dev-only surveys, one of each kind, with answers from the seeded alumni so the results screen has
-- something to show. The file name has to sort after R__dev_seed_alumni. Ids are fixed: re-running
-- this repeatable migration must not pile up new rows.
CREATE FUNCTION pg_temp.seed_id(code INT) RETURNS UUID LANGUAGE sql IMMUTABLE AS
$$ SELECT ('33333333-0000-4000-8000-' || lpad(code::text, 12, '0'))::uuid $$;

CREATE FUNCTION pg_temp.alumn_id(n INT) RETURNS UUID LANGUAGE sql IMMUTABLE AS
$$ SELECT ('d0000000-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid $$;

INSERT INTO surveys (id, title, description, ends_at, status, audience, created_at, updated_at)
VALUES (pg_temp.seed_id(1), 'Jak oceniasz działalność Klubu?',
        'Kilka pytań o wydarzenia i platformę. Zajmie około dwóch minut.',
        now() + interval '14 days', 'ACTIVE', 'VERIFIED_ALUMNI', now() - interval '3 days', now() - interval '3 days'),
       (pg_temp.seed_id(2), 'Tematy spotkań w przyszłym roku',
        'Pomóż nam wybrać, o czym rozmawiać na kolejnych spotkaniach.',
        now() + interval '30 days', 'ACTIVE', 'ALL_USERS', now() - interval '1 day', now() - interval '1 day'),
       (pg_temp.seed_id(3), 'Ankieta po zjeździe absolwentów', NULL,
        now() - interval '10 days', 'CLOSED', 'VERIFIED_ALUMNI', now() - interval '40 days', now() - interval '10 days')
ON CONFLICT DO NOTHING;

INSERT INTO survey_questions (id, survey_id, content, type, display_order, required)
VALUES (pg_temp.seed_id(101), pg_temp.seed_id(1), 'Jak często bierzesz udział w wydarzeniach Klubu?', 'SINGLE_CHOICE', 0, TRUE),
       (pg_temp.seed_id(102), pg_temp.seed_id(1), 'Jakie formy spotkań Cię interesują?', 'MULTI_CHOICE', 1, FALSE),
       (pg_temp.seed_id(103), pg_temp.seed_id(1), 'Oceń w skali od 1 do 5', 'GRID', 2, TRUE),
       (pg_temp.seed_id(104), pg_temp.seed_id(1), 'Co możemy poprawić?', 'TEXT', 3, FALSE),
       (pg_temp.seed_id(201), pg_temp.seed_id(2), 'Które tematy Cię interesują?', 'MULTI_CHOICE', 0, TRUE),
       (pg_temp.seed_id(202), pg_temp.seed_id(2), 'Twój własny pomysł na temat', 'TEXT', 1, FALSE),
       (pg_temp.seed_id(301), pg_temp.seed_id(3), 'Jak oceniasz zjazd?', 'SINGLE_CHOICE', 0, TRUE),
       (pg_temp.seed_id(302), pg_temp.seed_id(3), 'Co zapamiętasz najbardziej?', 'TEXT', 1, FALSE)
ON CONFLICT DO NOTHING;

INSERT INTO survey_question_options (id, question_id, label, display_order)
VALUES (pg_temp.seed_id(111), pg_temp.seed_id(101), 'Na każdym', 0),
       (pg_temp.seed_id(112), pg_temp.seed_id(101), 'Kilka razy w roku', 1),
       (pg_temp.seed_id(113), pg_temp.seed_id(101), 'Rzadko', 2),
       (pg_temp.seed_id(114), pg_temp.seed_id(101), 'Jeszcze nie byłem / nie byłam', 3),
       (pg_temp.seed_id(121), pg_temp.seed_id(102), 'Warsztaty', 0),
       (pg_temp.seed_id(122), pg_temp.seed_id(102), 'Wykłady gościnne', 1),
       (pg_temp.seed_id(123), pg_temp.seed_id(102), 'Networking', 2),
       (pg_temp.seed_id(124), pg_temp.seed_id(102), 'Spotkania online', 3),
       (pg_temp.seed_id(141), pg_temp.seed_id(103), '1', 0),
       (pg_temp.seed_id(142), pg_temp.seed_id(103), '2', 1),
       (pg_temp.seed_id(143), pg_temp.seed_id(103), '3', 2),
       (pg_temp.seed_id(144), pg_temp.seed_id(103), '4', 3),
       (pg_temp.seed_id(145), pg_temp.seed_id(103), '5', 4),
       (pg_temp.seed_id(211), pg_temp.seed_id(201), 'Sztuczna inteligencja', 0),
       (pg_temp.seed_id(212), pg_temp.seed_id(201), 'Kariera i rekrutacja', 1),
       (pg_temp.seed_id(213), pg_temp.seed_id(201), 'Startupy', 2),
       (pg_temp.seed_id(214), pg_temp.seed_id(201), 'Bezpieczeństwo', 3),
       (pg_temp.seed_id(311), pg_temp.seed_id(301), '1', 0),
       (pg_temp.seed_id(312), pg_temp.seed_id(301), '2', 1),
       (pg_temp.seed_id(313), pg_temp.seed_id(301), '3', 2),
       (pg_temp.seed_id(314), pg_temp.seed_id(301), '4', 3),
       (pg_temp.seed_id(315), pg_temp.seed_id(301), '5', 4)
ON CONFLICT DO NOTHING;

INSERT INTO survey_question_rows (id, question_id, label, display_order)
VALUES (pg_temp.seed_id(131), pg_temp.seed_id(103), 'Wydarzenia', 0),
       (pg_temp.seed_id(132), pg_temp.seed_id(103), 'Platforma', 1),
       (pg_temp.seed_id(133), pg_temp.seed_id(103), 'Komunikacja', 2)
ON CONFLICT DO NOTHING;

-- Twelve alumni answered the first survey and eight the closed one.
INSERT INTO survey_submissions (id, survey_id, user_id, submitted_at)
SELECT md5('survey-' || s.survey || '-' || n)::uuid, pg_temp.seed_id(s.survey), u.id, now() - n * interval '5 hours'
FROM (VALUES (1, 1, 12), (3, 13, 20)) AS s(survey, first_alumn, last_alumn)
CROSS JOIN LATERAL generate_series(s.first_alumn, s.last_alumn) AS n
JOIN users u ON u.id = pg_temp.alumn_id(n)
ON CONFLICT DO NOTHING;

INSERT INTO survey_answers (id, submission_id, survey_id, question_id, value)
SELECT md5('answer-' || a.question || '-' || n)::uuid, sub.id, sub.survey_id, pg_temp.seed_id(a.question), a.value
FROM generate_series(1, 20) AS n
JOIN survey_submissions sub ON sub.id = md5('survey-' || CASE WHEN n <= 12 THEN 1 ELSE 3 END || '-' || n)::uuid
CROSS JOIN LATERAL (VALUES
    (101, CASE WHEN n <= 12 THEN pg_temp.seed_id(111 + n % 4)::text END),
    -- Optional: every other alumn skipped it.
    (102, CASE WHEN n <= 12 AND n % 2 = 0
               THEN pg_temp.seed_id(121 + n % 4 / 2) || ',' || pg_temp.seed_id(123 + n % 3 / 2) END),
    (103, CASE WHEN n <= 12
               THEN pg_temp.seed_id(131) || ':' || pg_temp.seed_id(143 + n % 3) || ','
                 || pg_temp.seed_id(132) || ':' || pg_temp.seed_id(142 + n % 4) || ','
                 || pg_temp.seed_id(133) || ':' || pg_temp.seed_id(144 + n % 2) END),
    (104, CASE WHEN n <= 12 AND n % 3 = 0
               THEN (ARRAY['Więcej spotkań online, bo nie zawsze mogę przyjechać do Krakowa.',
                           'Wcześniejsze informacje o terminach.',
                           'Nagrania z wykładów na platformie.',
                           'Wszystko w porządku, tak trzymać!'])[n / 3] END),
    (301, CASE WHEN n > 12 THEN pg_temp.seed_id(312 + n % 4)::text END),
    (302, CASE WHEN n > 12 AND n % 2 = 1
               THEN (ARRAY['Rozmowy z ludźmi z mojego rocznika.',
                           'Zwiedzanie nowych laboratoriów.',
                           'Wieczór w klubie studenckim.',
                           'Wykład o historii wydziału.'])[(n - 11) / 2] END)
) AS a(question, value)
WHERE a.value IS NOT NULL
ON CONFLICT DO NOTHING;
