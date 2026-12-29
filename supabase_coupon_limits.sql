-- Codes that work a number of times, or only for one harmonium. Applied to Justprem.in 1.0 on 29 December 2026.
alter table public.coupons add column if not exists max_uses integer check (max_uses > 0), add column if not exists product_id text;
comment on column public.coupons.max_uses is 'How many orders may use this code. Empty: no limit.';
comment on column public.coupons.product_id is 'Only for this harmonium, an id of the table products. Empty: for every harmonium.';
alter table public.coupons add column if not exists collaboration boolean not null default false;
comment on column public.coupons.collaboration is 'An order with this code gets the collaboration email: pay later, one reel and three stories.';
