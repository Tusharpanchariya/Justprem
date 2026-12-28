-- Run after the Part 2 migrations. No payment is inferred from an email click.
begin;
create table if not exists public.academy_team_mail (
  enrollment_id uuid not null references public.course_enrollments(id) on delete cascade,
  recipient text not null,
  event_id uuid not null,
  claimed_at timestamptz not null default now(),
  sent_at timestamptz,
  primary key(enrollment_id,recipient,event_id)
);
alter table public.academy_team_mail enable row level security;
revoke all on public.academy_team_mail from anon,authenticated;
grant all on public.academy_team_mail to service_role;

create or replace function public.review_course_transfer(p_order uuid, p_received boolean)
returns boolean language plpgsql security invoker set search_path=public as $$
declare
  member record;
begin
  update checkout_orders set payment_status=case when p_received then 'paid' else 'wise_declined' end
    where id=p_order and payment_provider='wise' and payment_status='wise_review' and opened_at is not null;
  if not found then return false; end if;
  if not p_received then
    for member in update course_enrollments set status='revoked'
      where order_id=p_order and status='active' returning user_id,course_id
    loop
      delete from course_access_links where user_id=member.user_id and course_id=member.course_id;
    end loop;
  end if;
  return true;
end $$;
revoke all on function public.review_course_transfer(uuid,boolean) from public,anon,authenticated;
grant execute on function public.review_course_transfer(uuid,boolean) to service_role;
commit;
notify pgrst,'reload schema';
