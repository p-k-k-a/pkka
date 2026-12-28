-- Dev seed: topic groups with coordinators and members drawn from the seeded alumni, plus group requests in
-- each state, so the groups pages and the admin's request list are not empty. The file name sorts after
-- R__dev_seed_alumni, whose users it uses. No Discord role or channel: those are made by the bot.

INSERT INTO topic_groups (id, slug, name, description, coordinator_id, created_at, updated_at, version, last_join_digest_at)
VALUES
    ('44444444-4444-4444-8444-000000000001',
     'uczenie-maszynowe-w-praktyce',
     'Uczenie maszynowe w praktyce',
     'Wdrożenia modeli ML na produkcję: MLOps, monitoring, koszty. Spotkania raz w miesiącu.',
     'd0000000-0000-4000-8000-000000000002',
     now() - interval '90 days', now() - interval '90 days', 0, now()),
    ('44444444-4444-4444-8444-000000000002',
     'cloud-i-devops',
     'Cloud i DevOps',
     'Infrastruktura jako kod, Kubernetes, CI/CD i dyżury bez stresu.',
     'd0000000-0000-4000-8000-000000000004',
     now() - interval '60 days', now() - interval '60 days', 0, now()),
    ('44444444-4444-4444-8444-000000000003',
     'mentoring-pierwsza-praca',
     'Mentoring: pierwsza praca',
     'Absolwenci pomagają studentom i świeżym absolwentom wejść na rynek pracy.',
     'd0000000-0000-4000-8000-000000000001',
     now() - interval '30 days', now() - interval '30 days', 0, now())
ON CONFLICT (id) DO UPDATE SET
    slug           = EXCLUDED.slug,
    name           = EXCLUDED.name,
    description    = EXCLUDED.description,
    coordinator_id = EXCLUDED.coordinator_id;

-- The coordinator is always a member, as when a group is created in the app.
INSERT INTO topic_group_memberships (id, group_id, user_id, joined_at)
SELECT md5(m.group_id || m.n)::uuid,
       m.group_id::uuid,
       ('d0000000-0000-4000-8000-' || lpad(to_hex(m.n), 12, '0'))::uuid,
       now() - make_interval(days => m.n)
FROM (VALUES
    ('44444444-4444-4444-8444-000000000001', 2), ('44444444-4444-4444-8444-000000000001', 6),
    ('44444444-4444-4444-8444-000000000001', 18), ('44444444-4444-4444-8444-000000000001', 24),
    ('44444444-4444-4444-8444-000000000001', 28),
    ('44444444-4444-4444-8444-000000000002', 4), ('44444444-4444-4444-8444-000000000002', 13),
    ('44444444-4444-4444-8444-000000000002', 15), ('44444444-4444-4444-8444-000000000002', 19),
    ('44444444-4444-4444-8444-000000000003', 1), ('44444444-4444-4444-8444-000000000003', 12),
    ('44444444-4444-4444-8444-000000000003', 20), ('44444444-4444-4444-8444-000000000003', 26)
) AS m(group_id, n)
ON CONFLICT DO NOTHING;

-- One request per state: approved (it created the mentoring group), waiting, rejected.
INSERT INTO topic_group_requests (
    id, requester_id, proposed_name, description, status, reviewed_at, rejection_reason, created_group_id,
    created_at, updated_at, version
)
VALUES
    ('55555555-5555-4555-8555-000000000001',
     'd0000000-0000-4000-8000-000000000001',
     'Mentoring: pierwsza praca',
     'Chcemy łączyć studentów z absolwentami, którzy pomogą im znaleźć pierwszą pracę.',
     'APPROVED', now() - interval '30 days', NULL, '44444444-4444-4444-8444-000000000003',
     now() - interval '32 days', now() - interval '30 days', 0),
    ('55555555-5555-4555-8555-000000000002',
     'd0000000-0000-4000-8000-000000000009',
     'React Native i aplikacje mobilne',
     'Wymiana doświadczeń z budowania aplikacji mobilnych w React Native i natywnie.',
     'UNDER_REVIEW', NULL, NULL, NULL,
     now() - interval '2 days', now() - interval '2 days', 0),
    ('55555555-5555-4555-8555-000000000003',
     'd0000000-0000-4000-8000-000000000011',
     'Systemy wbudowane',
     'Firmware, mikrokontrolery, Linux embedded.',
     'REJECTED', now() - interval '10 days',
     'Bardzo podobny zakres ma już grupa „Cloud i DevOps”. Zaproponuj, proszę, temat, który jej nie powiela.',
     NULL,
     now() - interval '12 days', now() - interval '10 days', 0)
ON CONFLICT (id) DO UPDATE SET
    proposed_name    = EXCLUDED.proposed_name,
    description      = EXCLUDED.description,
    status           = EXCLUDED.status,
    rejection_reason = EXCLUDED.rejection_reason;
