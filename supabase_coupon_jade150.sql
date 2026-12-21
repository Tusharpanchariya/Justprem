-- Add JADE150 to an existing harmonium coupons table.
insert into public.coupons (code, description, discount_type, percent_off, fixed_discount_eur, is_active)
values ('JADE150', 'EUR 150 off your order', 'fixed_eur', null, 150.00, true)
on conflict (code) do update set
  description = excluded.description,
  discount_type = excluded.discount_type,
  percent_off = excluded.percent_off,
  fixed_discount_eur = excluded.fixed_discount_eur,
  is_active = excluded.is_active;
