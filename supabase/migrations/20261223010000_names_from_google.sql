-- Google sends a person's name as full_name or name instead of our display_name.
-- The email address is never used: names are shown in public.
create or replace function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  candidate text;
  chosen text;
begin
  if not coalesce(new.is_anonymous, false) then
    foreach candidate in array array[
      new.raw_user_meta_data ->> 'display_name',
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name'
    ] loop
      candidate := private.trimmed(left(private.trimmed(regexp_replace(candidate, '[[:cntrl:]]', '', 'g')), 50));
      if candidate <> '' and not private.has_blocked_word(candidate) then
        chosen := candidate;
        exit;
      end if;
    end loop;
    chosen := coalesce(chosen, 'Member');
  end if;
  insert into public.profiles (id, display_name) values (new.id, chosen);
  return new;
end $$;
