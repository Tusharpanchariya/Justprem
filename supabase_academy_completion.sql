-- Apply after supabase_sound_of_devotion_part_2.sql.
begin;
-- Playback, grants and quiz results must come through authenticated server handlers.
revoke insert, update, delete on public.lesson_progress, public.course_enrollments, public.quiz_attempts from authenticated, anon;
create unique index if not exists student_kirtans_active
  on public.student_kirtans(user_id,course_id) where status in ('waiting','complete');
create unique index if not exists reviews_feature_slot
  on public.reviews(course_id,featured_place) where is_visible and featured_place is not null;

create or replace function public.award_learning_step() returns trigger
language plpgsql security invoker set search_path = public as $$
declare
  settings jsonb;
  step_kind text;
  step_ref text;
  amount integer;
begin
  if new.course_id <> 'recorded-bhakti-foundation' then return new; end if;
  select value->'courses'->new.course_id into settings from academy_settings where key='academy';
  if tg_table_name='lesson_progress' then
    if new.status <> 'completed' then return new; end if;
    step_kind:='lesson';
    step_ref:=new.lesson_id;
    amount:=coalesce((settings->>'lovesPerLesson')::integer,10);
  else
    step_kind:='module';
    step_ref:=new.module_id;
    amount:=coalesce((settings->>'lovesPerModule')::integer,20);
  end if;
  insert into student_loves(user_id,course_id,kind,ref,loves)
    values(new.user_id,new.course_id,step_kind,step_ref,amount) on conflict do nothing;
  return new;
end $$;

drop trigger if exists award_lesson on public.lesson_progress;
create trigger award_lesson after insert or update of status on public.lesson_progress
  for each row execute function public.award_learning_step();
drop trigger if exists award_module on public.student_module_closings;
create trigger award_module after insert on public.student_module_closings
  for each row execute function public.award_learning_step();

insert into public.student_loves(user_id,course_id,kind,ref,loves)
select user_id,course_id,'lesson',lesson_id,
  coalesce((select (value->'courses'->'recorded-bhakti-foundation'->>'lovesPerLesson')::integer
            from public.academy_settings where key='academy'),10)
from public.lesson_progress where course_id='recorded-bhakti-foundation' and status='completed'
on conflict do nothing;

-- Lock the submission and issue the award, dated certificate and gift in one transaction.
create or replace function public.answer_student_kirtan(p_id uuid, p_complete boolean, p_words text, p_name text, p_note text)
returns integer language plpgsql security invoker set search_path=public as $$
declare
  item student_kirtans%rowtype;
  settings jsonb;
  total integer:=0;
begin
  select * into strict item from student_kirtans where id=p_id and status='waiting' and storage_path is not null for update;
  if not exists(select from course_enrollments where course_id=item.course_id and user_id=item.user_id and status='active')
    then raise exception 'Inactive course'; end if;
  if p_complete then
    if (select count(*) from student_loves where user_id=item.user_id and course_id=item.course_id and kind='lesson')<29
      or (select count(*) from student_module_closings where user_id=item.user_id and course_id=item.course_id)<5
      then raise exception 'Practice incomplete'; end if;
    select value->'courses'->item.course_id into settings from academy_settings where key='academy';
    insert into student_loves(user_id,course_id,kind,ref,loves) values
      (item.user_id,item.course_id,'kirtan','offering',coalesce((settings->>'lovesForKirtan')::integer,110))
      on conflict do nothing;
    insert into student_certificates(user_id,course_id,student_name,note)
      values(item.user_id,item.course_id,p_name,p_note);
    if coalesce((settings->>'giftOn')::boolean,true) then
      select sum(loves) into total from student_loves where user_id=item.user_id and course_id=item.course_id;
      if total>0 then
        insert into student_gifts(user_id,course_id,loves,source,expires_at)
          values(item.user_id,item.course_id,total,'course',now()+make_interval(months=>coalesce((settings->>'giftMonths')::integer,12)));
      end if;
    end if;
  end if;
  update student_kirtans set status=case when p_complete then 'complete' else 'again' end,
    teacher_words=p_words,answered_at=now() where id=item.id;
  return total;
end $$;
revoke all on function public.answer_student_kirtan(uuid,boolean,text,text,text) from public,anon,authenticated;
grant execute on function public.answer_student_kirtan(uuid,boolean,text,text,text) to service_role;
commit;
notify pgrst,'reload schema';
