-- Applied to the live database on 28 December 2026.
-- price_eur stays the price of today. While main_price_eur is set, price_eur is an offer that ends with offer_until.
alter table public.courses add column if not exists main_price_eur integer, add column if not exists offer_until date;
alter table public.courses add constraint courses_main_price_check check (main_price_eur is null or main_price_eur > price_eur);
comment on column public.courses.main_price_eur is 'The normal price while price_eur is an offer. Empty: there is no offer.';
comment on column public.courses.offer_until is 'Last day of the offer, until 23:59 Central European Time. Afterwards the store charges main_price_eur.';
