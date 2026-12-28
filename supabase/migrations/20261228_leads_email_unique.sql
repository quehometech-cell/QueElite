-- /api/leads upserts with ON CONFLICT (email). The existing unique index is on
-- lower(email), which Postgres cannot match, so every lead save failed (42P10).
alter table public.leads add constraint leads_email_key unique (email);
