-- The clock for the reminder one hour before a lesson, and for emails that must be sent again. Run once, after the new store code is live.
-- Vercel calls the store only once a day, so the database knocks every 10 minutes.
-- First choose a long random word, set it in Vercel as LESSONS_CRON_SECRET, and put the same word here in place of PUT-THE-WORD-HERE.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select vault.create_secret('PUT-THE-WORD-HERE', 'lessons_cron_secret');
select cron.schedule('live-lessons', '*/10 * * * *', $$
  select net.http_get(
    url := 'https://justpremstore.shop/api/cron/lessons',
    headers := jsonb_build_object('Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'lessons_cron_secret')),
    timeout_milliseconds := 55000
  );
$$);
-- To stop it: select cron.unschedule('live-lessons');
