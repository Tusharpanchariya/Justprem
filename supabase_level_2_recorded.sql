-- Level 2 without live lessons: its price, to be changed in the panel. Run once, on the day the two options go live.
-- The website uses 300 euros from the code until this row exists. No later price is decided, so main_price_eur stays empty.
insert into public.courses (id, slug, title, subtitle, description, price_eur, main_price_eur, offer_until, is_published)
values ('level-2-recorded', 'sound-of-devotion-level-2-recorded', 'Bhāva', 'Sound of Devotion, Level 2, without live lessons', '', 300, null, null, false)
on conflict (id) do nothing;
