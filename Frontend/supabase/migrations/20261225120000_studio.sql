-- Portfolio Studio: what the site shows, the draft being worked on, earlier versions, uploaded files, what visitors wrote,
-- counts and limits.
--
-- Who can do what:
--   visitors             nothing at all. The website's own server reads what is published and makes the pages from it.
--   a signed-in account  nothing, unless it is listed in studio.owners.
--   an owner             reads and changes the draft, publishes, manages files, and reads what visitors wrote.
--   the site's server    reads the published version, counts events, keeps limits, and puts what a visitor wrote into the
--                        inbox. It cannot read the draft or the inbox.
--
-- Every table is guarded twice: by grants (which role may touch it at all) and by row level security (only owners).
-- The schema "studio" is not exposed to the web. The functions at the end are the only way in.
--
-- To make an account an owner, create it under Authentication, Users, and then run:
--   insert into studio.owners (id) select id from auth.users where email = 'you@example.com';

create schema studio;
grant usage on schema studio to authenticated, service_role;

create table studio.owners (
  id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);

create function studio.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from studio.owners where id = (select auth.uid()))
$$;

/** Stops anything an owner has not asked for, with a clear reason instead of an empty answer. */
create function studio.must_own() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not studio.is_owner() then raise exception 'This account does not own the Studio' using errcode = '42501'; end if;
end $$;

revoke all on function studio.is_owner(), studio.must_own() from public;
grant execute on function studio.is_owner(), studio.must_own() to authenticated;

-- Tables ------------------------------------------------------------------------------------------------------------

/** Everything ever published. The newest is what the site shows. Nothing here is changed or removed afterwards. */
create table studio.versions (
  id integer generated always as identity primary key,
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  note text not null default '' check (char_length(note) <= 300),
  published_at timestamptz not null default now()
);

/** At most one row: the draft. */
create table studio.draft (
  only_one boolean primary key default true check (only_one),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  saved_at timestamptz not null default clock_timestamp()
);

/** Files that were uploaded and checked. The bytes are in the private bucket "studio". */
create table studio.files (
  path text primary key check (path ~ '^[a-z0-9][a-z0-9-]{2,90}\.(webp|jpg|pdf|mp4|webm|mp3|m4a|ogg|wav)$'),
  kind text not null check (kind in ('picture', 'document', 'video', 'sound')),
  name text not null check (char_length(name) between 1 and 120),
  bytes integer not null check (bytes > 0),
  width integer check (width > 0),
  height integer check (height > 0),
  added_at timestamptz not null default now()
);

/** What visitors write: questions for the jar, and messages from the contact form. */
create table studio.inbox (
  id integer generated always as identity primary key,
  kind text not null check (kind in ('question', 'message')),
  body text not null check (char_length(body) between 1 and 5000),
  name text not null default '' check (char_length(name) <= 100),
  email text not null default '' check (char_length(email) <= 200),
  state text not null default 'new' check (state in ('new', 'read', 'answered')),
  sent_at timestamptz not null default now()
);

/**
 * How often something happened on a day, and nothing about who did it. The event "visitor" is counted on somebody's first
 * visit of a day, under the number of days since their last one, or "new". Their browser remembers that, not this table.
 */
create table studio.counts (
  day date not null,
  event text not null check (event ~ '^[a-z]{2,20}$'),
  subject text not null default '' check (char_length(subject) <= 60),
  times integer not null check (times > 0),
  primary key (day, event, subject),
  check (event <> 'visitor' or subject ~ '^(new|[1-9][0-9]{0,3})$')
);

/** How much of a limit has been used. Keys hold one-way codes, never addresses, and rows go away soon after they end. */
create table studio.limits (
  key text primary key check (char_length(key) <= 120),
  used integer not null,
  until timestamptz not null
);

alter table studio.owners enable row level security;
alter table studio.versions enable row level security;
alter table studio.draft enable row level security;
alter table studio.files enable row level security;
alter table studio.inbox enable row level security;
alter table studio.counts enable row level security;
alter table studio.limits enable row level security;

create policy "owners read versions" on studio.versions for select to authenticated using ((select studio.is_owner()));
create policy "owners publish versions" on studio.versions for insert to authenticated with check ((select studio.is_owner()));
create policy "owners edit the draft" on studio.draft for all to authenticated using ((select studio.is_owner())) with check ((select studio.is_owner()));
create policy "owners manage files" on studio.files for all to authenticated using ((select studio.is_owner())) with check ((select studio.is_owner()));
create policy "owners look after the inbox" on studio.inbox for all to authenticated using ((select studio.is_owner())) with check ((select studio.is_owner()));
create policy "owners read counts" on studio.counts for select to authenticated using ((select studio.is_owner()));

grant select, insert on studio.versions to authenticated;
grant select, insert, update, delete on studio.draft, studio.files to authenticated;
grant select, update, delete on studio.inbox to authenticated;
grant select on studio.counts to authenticated;

grant select on studio.versions to service_role;
grant insert on studio.inbox to service_role;
grant select, insert, update on studio.counts to service_role;
grant select, insert, update, delete on studio.limits to service_role;

-- For the owner -----------------------------------------------------------------------------------------------------

create function public.studio_owner() returns boolean
language sql stable set search_path = '' as $$ select studio.is_owner() $$;

/** What the Studio starts with: the draft, if there is one, what is live, and how much in the inbox is new. */
create function public.studio_open() returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  perform studio.must_own();
  return jsonb_build_object(
    'draft', (select jsonb_build_object('content', d.content, 'saved_at', d.saved_at) from studio.draft d),
    'live', (select jsonb_build_object('content', v.content, 'id', v.id, 'published_at', v.published_at) from studio.versions v order by v.id desc limit 1),
    'waiting', (select count(*) from studio.inbox i where i.state = 'new')
  );
end $$;

/**
 * Saves the draft and returns when. "seen" is when the draft it replaces was saved, or null if there was none.
 * If it has been saved from somewhere else since, nothing is overwritten and the answer is null.
 */
create function public.studio_save(content jsonb, seen timestamptz default null) returns timestamptz
language plpgsql set search_path = '' as $$
declare at timestamptz;
begin
  perform studio.must_own();
  if seen is null then
    insert into studio.draft (content) values (studio_save.content) on conflict do nothing returning saved_at into at;
  else
    update studio.draft d set content = studio_save.content, saved_at = clock_timestamp() where d.saved_at = seen returning d.saved_at into at;
  end if;
  return at;
end $$;

create function public.studio_discard() returns void
language plpgsql set search_path = '' as $$
begin
  perform studio.must_own();
  delete from studio.draft where only_one;
end $$;

/**
 * Publishes and returns the new version's number. With "seen" it publishes the draft saved at that moment, which is
 * used up by it, and returns null if the draft has changed since it was checked. Without "seen" the draft is left alone.
 * "before" is what the site showed until now. It is kept as the first version, so that it can be restored as well.
 */
create function public.studio_publish(content jsonb, note text default '', seen timestamptz default null, before jsonb default null) returns integer
language plpgsql set search_path = '' as $$
declare v integer;
begin
  perform studio.must_own();
  if seen is not null then
    delete from studio.draft d where d.saved_at = seen;
    if not found then return null; end if;
  end if;
  if before is not null and not exists (select 1 from studio.versions) then
    insert into studio.versions (content, note) values (before, 'As it was before the Studio');
  end if;
  insert into studio.versions (content, note) values (studio_publish.content, studio_publish.note) returning id into v;
  return v;
end $$;

create function public.studio_history() returns table (id integer, note text, published_at timestamptz)
language plpgsql stable set search_path = '' as $$
begin
  perform studio.must_own();
  return query select v.id, v.note, v.published_at from studio.versions v order by v.id desc limit 500;
end $$;

create function public.studio_version(version integer) returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  perform studio.must_own();
  return (select v.content from studio.versions v where v.id = version);
end $$;

create function public.studio_files() returns setof studio.files
language plpgsql stable set search_path = '' as $$
begin
  perform studio.must_own();
  return query select * from studio.files f order by f.added_at desc limit 1000;
end $$;

create function public.studio_file_add(path text, kind text, name text, bytes integer, width integer default null, height integer default null) returns setof studio.files
language plpgsql set search_path = '' as $$
begin
  perform studio.must_own();
  return query insert into studio.files (path, kind, name, bytes, width, height)
    values (studio_file_add.path, studio_file_add.kind, studio_file_add.name, studio_file_add.bytes, studio_file_add.width, studio_file_add.height) returning *;
end $$;

create function public.studio_file_rename(path text, name text) returns void
language plpgsql set search_path = '' as $$
begin
  perform studio.must_own();
  update studio.files f set name = studio_file_rename.name where f.path = studio_file_rename.path;
end $$;

create function public.studio_file_remove(path text) returns void
language plpgsql set search_path = '' as $$
begin
  perform studio.must_own();
  delete from studio.files f where f.path = studio_file_remove.path;
end $$;

/** What visitors wrote, newest first, two hundred at a time. "before" is the last one that has been seen already. */
create function public.studio_inbox(before integer default null) returns jsonb
language plpgsql stable set search_path = '' as $$
begin
  perform studio.must_own();
  return (select coalesce(jsonb_agg(to_jsonb(x) order by x.id desc), '[]') from
    (select * from studio.inbox i where studio_inbox.before is null or i.id < studio_inbox.before order by i.id desc limit 200) x);
end $$;

create function public.studio_inbox_mark(id integer, state text) returns void
language plpgsql set search_path = '' as $$
begin
  perform studio.must_own();
  update studio.inbox i set state = studio_inbox_mark.state where i.id = studio_inbox_mark.id;
end $$;

/** The owner has seen everything up to this one, so none of it is new any more. */
create function public.studio_inbox_seen(upto integer) returns void
language plpgsql set search_path = '' as $$
begin
  perform studio.must_own();
  update studio.inbox i set state = 'read' where i.state = 'new' and i.id <= studio_inbox_seen.upto;
end $$;

create function public.studio_inbox_remove(id integer) returns void
language plpgsql set search_path = '' as $$
begin
  perform studio.must_own();
  delete from studio.inbox i where i.id = studio_inbox_remove.id;
end $$;

/**
 * How many different visitors came from one day to another. Everybody is counted once, on the first of their days in that
 * time: that is the day on which their last visit lies before it began, or on which they were new. Who was last here
 * before the counting began is not in the numbers yet, so nothing earlier than that is looked at. Without a first day, it
 * is everybody since then.
 */
create function studio.visitors(a date, b date) returns bigint
language sql stable set search_path = '' as $$
  select coalesce(sum(c.times), 0)::bigint from studio.counts c, (select greatest(a, min(d.day)) as a from studio.counts d where d.event = 'visitor') first
  where c.event = 'visitor' and c.day between first.a and b and case c.subject when 'new' then true else c.subject::integer > c.day - first.a end
$$;

/** How often each thing happened from one day to another. "visitor" is the number of different visitors, "new" those who had never been here. */
create function studio.sums(a date, b date) returns jsonb
language sql stable set search_path = '' as $$
  select coalesce((select jsonb_object_agg(x.event, x.times) from
      (select c.event, sum(c.times) as times from studio.counts c where c.day between a and b and c.event <> 'visitor' group by c.event) x), '{}')
    || jsonb_build_object('visitor', studio.visitors(a, b),
      'new', (select coalesce(sum(c.times), 0) from studio.counts c where c.day between a and b and c.event = 'visitor' and c.subject = 'new'))
$$;

revoke all on function studio.visitors(date, date), studio.sums(date, date) from public;
grant execute on function studio.visitors(date, date), studio.sums(date, date) to authenticated;
grant execute on function studio.visitors(date, date) to service_role;

/**
 * The numbers for a stretch of days, which "spans" cuts into the columns of a chart: [{"a": "2027-01-01", "b": "2027-01-07"}].
 * It returns the sums of all of it, of just as many days before, and of each column, what exactly was opened, read and
 * pressed, and how many visitors there have ever been, since when.
 */
create function public.studio_numbers(spans jsonb) returns jsonb
language plpgsql stable set search_path = '' as $$
declare a date; b date;
begin
  perform studio.must_own();
  select min(s.a), max(s.b) into a, b from jsonb_to_recordset(spans) as s (a date, b date);
  return jsonb_build_object(
    'all', studio.sums(a, b),
    'before', studio.sums(a - (b - a + 1), a - 1),
    'columns', (select coalesce(jsonb_agg(studio.sums(s.a, s.b) order by s.a), '[]') from jsonb_to_recordset(spans) as s (a date, b date)),
    'subjects', (select coalesce(jsonb_agg(jsonb_build_array(x.event, x.subject, x.times) order by x.times desc, x.subject), '[]') from
      (select c.event, c.subject, sum(c.times) as times from studio.counts c where c.day between a and b and c.subject <> '' and c.event <> 'visitor' group by c.event, c.subject) x),
    'ever', studio.visitors(null, 'infinity'),
    'since', (select min(c.day) from studio.counts c)
  );
end $$;

-- For the site's server ---------------------------------------------------------------------------------------------

/** What is published now, or null before the first time. */
create function public.site_content() returns jsonb
language sql stable set search_path = '' as $$ select v.content from studio.versions v order by v.id desc limit 1 $$;

/**
 * Adds to today's counts: [{"event": "section", "subject": "about", "times": 1}]. Days follow the clock in Hyderabad, where
 * the owner reads them. Where visitors come from is the one name that somebody else could make up. So once a day has sixty
 * of them, new ones are counted together.
 */
create function public.site_count(list jsonb) returns void
language sql set search_path = '' as $$
  with today as (select (now() at time zone 'Asia/Kolkata')::date as day),
  told as (
    select x.event, x.times, case when x.event = 'source'
        and not exists (select 1 from studio.counts k, today t where k.day = t.day and k.event = 'source' and k.subject = x.subject)
        and (select count(*) from studio.counts k, today t where k.day = t.day and k.event = 'source') >= 60
      then 'other' else x.subject end as subject
    from jsonb_to_recordset(list) as x (event text, subject text, times integer)
  )
  insert into studio.counts as c (day, event, subject, times)
  select t.day, o.event, o.subject, sum(o.times) from told o, today t group by t.day, o.event, o.subject
  order by o.event, o.subject -- always in the same order, so that two requests can never wait for each other
  on conflict (day, event, subject) do update set times = c.times + excluded.times
$$;

/** Puts something into the inbox. It is counted as well, so the jar can say how many questions there were, whatever becomes of them. */
create function public.site_keep(kind text, body text, name text default '', email text default '') returns void
language plpgsql set search_path = '' as $$
begin
  insert into studio.inbox (kind, body, name, email) values (site_keep.kind, site_keep.body, site_keep.name, site_keep.email);
  perform public.site_count(jsonb_build_array(jsonb_build_object('event', 'kept', 'subject', site_keep.kind, 'times', 1)));
end $$;

/** The two numbers that visitors may see: how many have been here, and how many questions are in the jar. */
create function public.site_numbers() returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('visitors', studio.visitors(null, 'infinity'), 'questions', (select coalesce(sum(c.times), 0) from studio.counts c where c.event = 'kept' and c.subject = 'question'))
$$;

/**
 * Counts one use against every limit in the list: [{"key": "...", "most": 12, "minutes": 10}].
 * If any of them is used up, none is counted and the answer is false.
 */
create function public.site_spend(limits jsonb) returns boolean
language plpgsql set search_path = '' as $$
declare l record; now_used integer;
begin
  delete from studio.limits where key in (select s.key from studio.limits s where s.until < now() for update skip locked);
  -- Always in the same order, so that two requests can never wait for each other.
  for l in select x.key, x.most, x.minutes from jsonb_to_recordset(limits) as x (key text, most integer, minutes integer) order by x.key loop
    insert into studio.limits as s (key, used, until) values (l.key, 1, now() + make_interval(mins => l.minutes))
      on conflict (key) do update set
        used = case when s.until <= now() then 1 else s.used + 1 end,
        until = case when s.until <= now() then excluded.until else s.until end
      returning s.used into now_used;
    if now_used > l.most then raise exception using errcode = 'P0001', message = 'used up'; end if;
  end loop;
  return true;
exception when sqlstate 'P0001' then
  return false; -- everything counted above is undone
end $$;

-- By default anyone may call a new function. These are for the owner or for the site's server, and nobody else.
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as name, p.proname from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname ~ '^(studio|site)_' loop
    execute format('revoke all on function %s from public, anon, authenticated, service_role', f.name);
    execute format('grant execute on function %s to %I', f.name, case when f.proname ~ '^site_' then 'service_role' else 'authenticated' end);
  end loop;
end $$;

-- Files -------------------------------------------------------------------------------------------------------------
-- "studio" is private and holds everything uploaded. Publishing copies what the site uses into "site", which is public,
-- and removes what it no longer uses. So a picture in a draft, or an old résumé, is never public.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
select id, id, id = 'site', 50 * 1024 * 1024, array['image/webp', 'image/jpeg', 'application/pdf', 'video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav']
from unnest(array['studio', 'site']) as id
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "studio owners read files" on storage.objects for select to authenticated using (bucket_id in ('studio', 'site') and (select studio.is_owner()));
create policy "studio owners add files" on storage.objects for insert to authenticated with check (bucket_id in ('studio', 'site') and (select studio.is_owner()));
create policy "studio owners remove files" on storage.objects for delete to authenticated using (bucket_id in ('studio', 'site') and (select studio.is_owner()));
