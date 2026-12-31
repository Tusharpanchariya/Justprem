-- Every paid harmonium order lowers the stock by itself. Applied to Justprem.in 1.0 on 29 December 2026.
-- The tables stock_movements and stock_on_hand and the Products page of the admin were there before.
create function public.count_harmonium_sale()
returns trigger language plpgsql security definer set search_path to '' as $$
declare
  -- A collaboration order is paid later, but its harmonium leaves at once.
  sold boolean := new.payment_status = 'paid'
    or (new.payment_status = 'awaiting_payment' and new.payment_provider = 'wise' and new.order_snapshot ->> 'collaboration' = 'true');
begin
  if sold then
    insert into public.stock_movements (product_id, change, reason, unit_cost_eur, order_id)
    select p.id, -sum((i ->> 'quantity')::int), 'sale', max(c.unit_cost_eur), new.id
    from jsonb_array_elements(new.order_snapshot -> 'items') i
    -- The ids of the harmoniums in the code of the store, and their ids in the table products.
    join (values ('1', 'saraswati'), ('2', 'prithvi'), ('3', 'kali'), ('4', 'lalita'), ('5', 'radha-prema'),
                 ('6', 'kirtan-mini-deluxe'), ('8', 'saffron'), ('9', 'aura-mini'), ('10', 'sage')) as shop(item, product)
      on shop.item = i ->> 'id'
    join public.products p on p.id = shop.product
    left join public.product_private c on c.product_id = p.id
    group by p.id
    on conflict (order_id, product_id) where reason = 'sale' do nothing;
  else
    delete from public.stock_movements where order_id = new.id and reason = 'sale';
  end if;
  return null;
exception when others then
  -- A payment is always saved, also when the stock cannot be counted.
  raise warning 'Stock not counted for order %: %', new.id, sqlerrm;
  return null;
end $$;
revoke execute on function public.count_harmonium_sale() from public, anon, authenticated;

create trigger count_harmonium_sale after update of payment_status, payment_provider on public.checkout_orders
for each row when (old.payment_status is distinct from new.payment_status or old.payment_provider is distinct from new.payment_provider)
execute function public.count_harmonium_sale();
