-- Run once in Supabase Dashboard -> SQL Editor.
-- Creates a dedicated table for harmonium coupon codes and seeds promotional codes.

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(trim(code)) and char_length(code) between 2 and 40),
  description text not null,
  discount_type text not null check (discount_type in ('percentage', 'fixed_eur')),
  percent_off numeric(5,2) check (percent_off is null or (percent_off > 0 and percent_off <= 100)),
  fixed_discount_eur numeric(10,2) check (fixed_discount_eur is null or fixed_discount_eur > 0),
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  check (
    (discount_type = 'percentage' and percent_off is not null and fixed_discount_eur is null)
    or
    (discount_type = 'fixed_eur' and fixed_discount_eur is not null and percent_off is null)
  )
);

alter table public.coupons enable row level security;
revoke all on public.coupons from anon, authenticated;
grant all on public.coupons to service_role;

delete from public.coupons where code = 'JUSTPREM50';

insert into public.coupons (code, description, discount_type, percent_off, fixed_discount_eur, is_active)
values
  ('JUSTPREM200', 'EUR 200 off your order', 'fixed_eur', null, 200.00, true),
  ('JUSTPREM150', 'EUR 150 off your order', 'fixed_eur', null, 150.00, true),
  ('JADE150', 'EUR 150 off your order', 'fixed_eur', null, 150.00, true),
  ('JUSTPREM350', 'EUR 350 off your order', 'fixed_eur', null, 350.00, true)
on conflict (code) do update
set
  description = excluded.description,
  discount_type = excluded.discount_type,
  percent_off = excluded.percent_off,
  fixed_discount_eur = excluded.fixed_discount_eur,
  is_active = excluded.is_active;
