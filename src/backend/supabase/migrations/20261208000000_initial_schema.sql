create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema private revoke execute on functions from public;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  starts_on date not null,
  week_count smallint not null check (week_count > 0),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  term_id uuid not null,
  name text not null check (length(btrim(name)) > 0),
  course_code text,
  instructor text,
  location text,
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (term_id, owner_id) references public.terms (id, owner_id) on delete restrict
);

create table public.course_meetings (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  week_start smallint not null check (week_start > 0),
  week_end smallint not null check (week_end >= week_start),
  start_time time not null,
  end_time time not null,
  location text,
  check (start_time < end_time)
);

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  request_id uuid not null default gen_random_uuid(),
  term_id uuid references public.terms (id) on delete restrict,
  course_id uuid references public.courses (id) on delete set null,
  title text not null check (length(btrim(title)) > 0),
  body text,
  description text,
  source_url text,
  week_number smallint check (week_number is null or week_number > 0),
  material_type text,
  due_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'active')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, request_id)
);

create table public.attachments (
  id uuid primary key,
  material_id uuid not null references public.materials (id) on delete cascade,
  storage_path text not null unique,
  file_name text not null check (length(btrim(file_name)) > 0),
  mime_type text not null check (length(btrim(mime_type)) > 0),
  size_bytes bigint not null check (size_bytes > 0),
  status text not null default 'pending' check (status in ('pending', 'ready')),
  created_at timestamptz not null default now()
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  created_at timestamptz not null default now(),
  unique (owner_id, id)
);
create unique index tags_owner_name_lower_uidx on public.tags (owner_id, lower(name));

create table public.material_tags (
  material_id uuid not null references public.materials (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (material_id, tag_id)
);

create table public.study_groups (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  request_id uuid not null default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  description text,
  created_at timestamptz not null default now(),
  unique (created_by, request_id)
);

create table public.group_members (
  group_id uuid not null references public.study_groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  status text not null default 'active' check (status in ('active', 'inactive')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create table public.group_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups (id) on delete cascade,
  invited_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  invitee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'revoked', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create unique index group_invitations_pending_uidx
  on public.group_invitations (group_id, invitee_id) where status = 'pending';

create table public.material_group_shares (
  material_id uuid not null references public.materials (id) on delete cascade,
  group_id uuid not null references public.study_groups (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (material_id, group_id)
);

create table public.personal_tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  request_id uuid not null default gen_random_uuid(),
  source_material_id uuid references public.materials (id) on delete set null,
  title text not null check (length(btrim(title)) > 0),
  due_at timestamptz,
  status text not null default 'open' check (status in ('open', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, request_id)
);

create table public.group_tasks (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.study_groups (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  request_id uuid not null default gen_random_uuid(),
  assignee_id uuid references auth.users (id) on delete set null,
  source_material_id uuid references public.materials (id) on delete set null,
  title text not null check (length(btrim(title)) > 0),
  due_at timestamptz,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (created_by, request_id)
);

create index terms_owner_starts_on_idx on public.terms (owner_id, starts_on desc);
create index courses_term_name_idx on public.courses (term_id, name);
create index course_meetings_course_weekday_idx on public.course_meetings (course_id, weekday, week_start);
create index materials_owner_created_idx on public.materials (owner_id, created_at desc, id desc);
create index materials_course_created_idx on public.materials (course_id, created_at desc, id desc);
create index materials_owner_status_idx on public.materials (owner_id, status);
create index attachments_material_status_idx on public.attachments (material_id, status);
create index group_members_user_group_idx on public.group_members (user_id, group_id) where status = 'active';
create index group_invitations_invitee_status_expiry_idx on public.group_invitations (invitee_id, status, expires_at);
create index material_group_shares_group_material_idx on public.material_group_shares (group_id, material_id);
create index personal_tasks_owner_status_due_idx on public.personal_tasks (owner_id, status, due_at);
create index group_tasks_group_status_due_idx on public.group_tasks (group_id, status, due_at);
create index group_tasks_assignee_due_idx on public.group_tasks (assignee_id, due_at);

create or replace function private.is_active_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members gm
    where gm.group_id = p_group_id
      and gm.user_id = auth.uid()
      and gm.status = 'active'
  );
$$;
revoke all on function private.is_active_group_member(uuid) from public, anon;
grant execute on function private.is_active_group_member(uuid) to authenticated;

create or replace function private.material_files_bucket_name()
returns text
language sql
immutable
set search_path = ''
as $$ select 'material-files'::text $$;
revoke all on function private.material_files_bucket_name() from public, anon;
grant execute on function private.material_files_bucket_name() to authenticated;

create or replace function private.is_material_owner(p_material_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.materials m
    where m.id = p_material_id
      and m.owner_id = auth.uid()
  );
$$;
revoke all on function private.is_material_owner(uuid) from public, anon;
grant execute on function private.is_material_owner(uuid) to authenticated;

create or replace function private.is_group_creator(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.study_groups g
    where g.id = p_group_id
      and g.created_by = auth.uid()
  );
$$;
revoke all on function private.is_group_creator(uuid) from public, anon;
grant execute on function private.is_group_creator(uuid) to authenticated;

create or replace function private.can_read_material(p_material_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.materials m
    where m.id = p_material_id
      and (
        m.owner_id = auth.uid()
        or (
          m.status = 'active'
          and exists (
            select 1
            from public.material_group_shares s
            join public.group_members gm on gm.group_id = s.group_id
            where s.material_id = m.id
              and gm.user_id = auth.uid()
              and gm.status = 'active'
          )
        )
      )
  );
$$;
revoke all on function private.can_read_material(uuid) from public, anon;
grant execute on function private.can_read_material(uuid) to authenticated;

create or replace function private.material_is_shared_with_active_member(p_material_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.material_group_shares s
    join public.group_members gm on gm.group_id = s.group_id
    where s.material_id = p_material_id
      and gm.user_id = auth.uid()
      and gm.status = 'active'
  );
$$;
revoke all on function private.material_is_shared_with_active_member(uuid) from public, anon;
grant execute on function private.material_is_shared_with_active_member(uuid) to authenticated;

create or replace function private.can_read_attachment(p_attachment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.attachments a
    join public.materials m on m.id = a.material_id
    where a.id = p_attachment_id
      and (
        m.owner_id = auth.uid()
        or (
          a.status = 'ready'
          and m.status = 'active'
          and exists (
            select 1
            from public.material_group_shares s
            join public.group_members gm on gm.group_id = s.group_id
            where s.material_id = m.id
              and gm.user_id = auth.uid()
              and gm.status = 'active'
          )
        )
      )
  );
$$;
revoke all on function private.can_read_attachment(uuid) from public, anon;
grant execute on function private.can_read_attachment(uuid) to authenticated;

create or replace function private.can_read_tag(p_tag_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tags t
    where t.id = p_tag_id
      and (
        t.owner_id = auth.uid()
        or exists (
          select 1
          from public.material_tags mt
          join public.materials m on m.id = mt.material_id
          where mt.tag_id = t.id
            and m.status = 'active'
            and exists (
              select 1
              from public.material_group_shares s
              join public.group_members gm on gm.group_id = s.group_id
              where s.material_id = m.id
                and gm.user_id = auth.uid()
                and gm.status = 'active'
            )
        )
      )
  );
$$;
revoke all on function private.can_read_tag(uuid) from public, anon;
grant execute on function private.can_read_tag(uuid) to authenticated;

create or replace function private.shares_active_group_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.group_members mine
    join public.group_members theirs on theirs.group_id = mine.group_id
    where mine.user_id = auth.uid()
      and mine.status = 'active'
      and theirs.user_id = p_user_id
      and theirs.status = 'active'
  );
$$;
revoke all on function private.shares_active_group_with(uuid) from public, anon;
grant execute on function private.shares_active_group_with(uuid) to authenticated;

create or replace function private.is_allowed_material_file(
  p_mime_type text,
  p_size_bytes bigint
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_size_bytes between 1 and 20971520, false)
    and p_mime_type in (
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/heic',
      'image/heif',
      'application/pdf',
      'text/plain',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    );
$$;
revoke all on function private.is_allowed_material_file(text, bigint) from public, anon;

create or replace function private.can_access_pending_draft_object(
  p_bucket_id text,
  p_object_name text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_bucket_id = private.material_files_bucket_name()
    and exists (
      select 1
      from public.attachments a
      join public.materials m on m.id = a.material_id
      where a.storage_path = p_object_name
        and a.status = 'pending'
        and m.status = 'draft'
        and m.owner_id = auth.uid()
        and p_object_name = m.owner_id::text || '/' || m.id::text || '/' || a.id::text
    );
$$;
revoke all on function private.can_access_pending_draft_object(text, text) from public, anon;
grant execute on function private.can_access_pending_draft_object(text, text) to authenticated;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.set_updated_at() from public, anon, authenticated;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.add_group_creator_as_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.group_members (group_id, user_id, role, status)
  values (new.id, new.created_by, 'owner', 'active');
  return new;
end;
$$;
revoke all on function public.add_group_creator_as_member() from public, anon, authenticated;
create trigger study_group_creator_membership
  after insert on public.study_groups
  for each row execute function public.add_group_creator_as_member();

create or replace function public.check_material_ownership()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.term_id is not null and not exists (
    select 1 from public.terms t where t.id = new.term_id and t.owner_id = new.owner_id
  ) then
    raise exception using errcode = '23503', message = 'material term must belong to its owner';
  end if;
  if new.course_id is not null and not exists (
    select 1 from public.courses c
    where c.id = new.course_id and c.owner_id = new.owner_id and c.term_id is not distinct from new.term_id
  ) then
    raise exception using errcode = '23503', message = 'material course must match its owner and term';
  end if;
  return new;
end;
$$;
revoke all on function public.check_material_ownership() from public, anon, authenticated;
create trigger materials_owner_consistency
  before insert or update of owner_id, term_id, course_id on public.materials
  for each row execute function public.check_material_ownership();

create or replace function public.check_course_meeting_weeks()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_week_count smallint;
begin
  select t.week_count into v_week_count
  from public.courses c join public.terms t on t.id = c.term_id
  where c.id = new.course_id;
  if v_week_count is null or new.week_end > v_week_count then
    raise exception using errcode = '23514', message = 'meeting week range exceeds term';
  end if;
  return new;
end;
$$;
revoke all on function public.check_course_meeting_weeks() from public, anon, authenticated;
create trigger course_meetings_term_weeks
  before insert or update of course_id, week_start, week_end on public.course_meetings
  for each row execute function public.check_course_meeting_weeks();

create or replace function public.check_share_target()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from public.materials m where m.id = new.material_id and m.status = 'active')
     or (auth.uid() is not null and not exists (
       select 1 from public.materials m
       where m.id = new.material_id and m.owner_id = auth.uid()
     )) then
    raise exception using errcode = '42501', message = 'only an owned active material can be shared';
  end if;
  if auth.uid() is not null and not private.is_active_group_member(new.group_id) then
    raise exception using errcode = '42501', message = 'sharing requires current group membership';
  end if;
  return new;
end;
$$;
revoke all on function public.check_share_target() from public, anon, authenticated;
create trigger material_share_target_check
  before insert or update on public.material_group_shares
  for each row execute function public.check_share_target();

create or replace function public.check_group_task_links()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.assignee_id is not null and not exists (
    select 1 from public.group_members gm
    where gm.group_id = new.group_id and gm.user_id = new.assignee_id and gm.status = 'active'
  ) then
    raise exception using errcode = '23514', message = 'assignee must be an active group member';
  end if;
  if new.source_material_id is not null and not exists (
    select 1 from public.material_group_shares s
    where s.material_id = new.source_material_id and s.group_id = new.group_id
  ) then
    raise exception using errcode = '23514', message = 'source material must be shared with the group';
  end if;
  return new;
end;
$$;
revoke all on function public.check_group_task_links() from public, anon, authenticated;
create trigger group_task_link_check
  before insert or update of group_id, assignee_id, source_material_id on public.group_tasks
  for each row execute function public.check_group_task_links();

create or replace function public.prepare_material_attachment(
  p_material_id uuid,
  p_attachment_id uuid,
  p_file_name text,
  p_mime_type text,
  p_size_bytes bigint
)
returns setof public.attachments
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;
  if p_attachment_id is null or p_file_name is null or length(btrim(p_file_name)) = 0
     or p_mime_type is null or length(btrim(p_mime_type)) = 0
     or p_size_bytes is null or p_size_bytes <= 0 then
    raise exception using errcode = '22023', message = 'invalid attachment metadata';
  end if;
  if not private.is_allowed_material_file(p_mime_type, p_size_bytes) then
    raise exception using errcode = '23514', message = 'attachment type or size is not allowed';
  end if;
  if not exists (
    select 1 from public.materials m
    where m.id = p_material_id and m.owner_id = auth.uid() and m.status = 'draft'
  ) then
    raise exception using errcode = '42501', message = 'draft unavailable';
  end if;
  return query
  select a.*
  from public.attachments a
  where a.id = p_attachment_id
    and a.material_id = p_material_id
    and a.storage_path = auth.uid()::text || '/' || p_material_id::text || '/' || p_attachment_id::text
    and a.file_name = p_file_name
    and a.mime_type = p_mime_type
    and a.size_bytes = p_size_bytes;
  if found then
    return;
  end if;
  if exists (select 1 from public.attachments a where a.id = p_attachment_id) then
    raise exception using errcode = '23505', message = 'attachment request conflicts with existing metadata';
  end if;
  return query
  insert into public.attachments (id, material_id, storage_path, file_name, mime_type, size_bytes)
  values (
    p_attachment_id,
    p_material_id,
    auth.uid()::text || '/' || p_material_id::text || '/' || p_attachment_id::text,
    p_file_name,
    p_mime_type,
    p_size_bytes
  )
  on conflict (id) do nothing
  returning *;
  if found then
    return;
  end if;
  return query
  select a.*
  from public.attachments a
  where a.id = p_attachment_id
    and a.material_id = p_material_id
    and a.storage_path = auth.uid()::text || '/' || p_material_id::text || '/' || p_attachment_id::text
    and a.file_name = p_file_name
    and a.mime_type = p_mime_type
    and a.size_bytes = p_size_bytes;
  if not found then
    raise exception using errcode = '23505', message = 'attachment request conflicts with existing metadata';
  end if;
end;
$$;
revoke all on function public.prepare_material_attachment(uuid, uuid, text, text, bigint) from public, anon;
grant execute on function public.prepare_material_attachment(uuid, uuid, text, text, bigint) to authenticated;

create or replace function public.finalize_material(p_material_id uuid)
returns setof public.materials
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_material public.materials%rowtype;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;
  select * into v_material
  from public.materials m
  where m.id = p_material_id and m.owner_id = auth.uid()
  for update;
  if not found or v_material.status <> 'draft' then
    raise exception using errcode = '42501', message = 'draft unavailable';
  end if;

  if exists (
    select 1
    from public.attachments a
    left join storage.objects o
      on o.bucket_id = private.material_files_bucket_name() and o.name = a.storage_path
    where a.material_id = p_material_id
      and (
        o.id is null
        or case when coalesce(o.metadata ->> 'size', '') ~ '^[0-9]+$'
                then (o.metadata ->> 'size')::bigint
                else -1 end <> a.size_bytes
      )
  ) then
    raise exception using errcode = '23514', message = 'attachment object missing or size mismatch';
  end if;

  if length(btrim(coalesce(v_material.body, ''))) = 0
     and length(btrim(coalesce(v_material.source_url, ''))) = 0
     and not exists (
       select 1 from public.attachments a
       where a.material_id = p_material_id and a.status in ('pending', 'ready')
     ) then
    raise exception using errcode = '23514', message = 'material requires content or an attachment';
  end if;

  update public.attachments a set status = 'ready'
  where a.material_id = p_material_id and a.status = 'pending';
  update public.materials m set status = 'active', updated_at = now()
  where m.id = p_material_id returning m.* into v_material;
  return next v_material;
end;
$$;
revoke all on function public.finalize_material(uuid) from public, anon;
grant execute on function public.finalize_material(uuid) to authenticated;

create or replace function public.cancel_material_draft(p_material_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_attachment_count integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;

  perform 1
  from public.materials m
  where m.id = p_material_id
    and m.owner_id = auth.uid()
    and m.status = 'draft'
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'draft unavailable';
  end if;

  select count(*)::integer into v_attachment_count
  from public.attachments a
  where a.material_id = p_material_id;

  if exists (
    select 1
    from public.attachments a
    join storage.objects o
      on o.bucket_id = private.material_files_bucket_name() and o.name = a.storage_path
    where a.material_id = p_material_id
  ) then
    raise exception using errcode = '23514', message = 'draft attachment objects still exist';
  end if;

  delete from public.materials m
  where m.id = p_material_id
    and m.owner_id = auth.uid()
    and m.status = 'draft';

  return jsonb_build_object(
    'cancelled', true,
    'attachment_count', v_attachment_count
  );
end;
$$;
revoke all on function public.cancel_material_draft(uuid) from public, anon;
grant execute on function public.cancel_material_draft(uuid) to authenticated;

create or replace function public.set_material_shares(
  p_material_id uuid,
  p_group_ids uuid[]
)
returns setof public.material_group_shares
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group_id uuid;
  v_count integer;
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'authentication required';
  end if;
  if p_group_ids is null or array_position(p_group_ids, null) is not null then
    raise exception using errcode = '22023', message = 'group IDs are required';
  end if;

  select count(*)::integer into v_count
  from unnest(p_group_ids) as expanded(group_id);
  if v_count <> (
    select count(distinct expanded.group_id)::integer
    from unnest(p_group_ids) as expanded(group_id)
  ) then
    raise exception using errcode = '22023', message = 'duplicate group ID';
  end if;

  perform 1
  from public.materials m
  where m.id = p_material_id
    and m.owner_id = auth.uid()
    and m.status = 'active'
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'active material unavailable';
  end if;

  if exists (
    select 1
    from unnest(p_group_ids) as requested(group_id)
    where not private.is_active_group_member(requested.group_id)
  ) then
    raise exception using errcode = '42501', message = 'sharing requires current group membership';
  end if;

  delete from public.material_group_shares s
  where s.material_id = p_material_id
    and not (s.group_id = any (p_group_ids));

  foreach v_group_id in array p_group_ids loop
    insert into public.material_group_shares (material_id, group_id)
    values (p_material_id, v_group_id)
    on conflict (material_id, group_id) do nothing;
  end loop;

  return query
  select s.*
  from public.material_group_shares s
  where s.material_id = p_material_id
  order by s.group_id;
end;
$$;
revoke all on function public.set_material_shares(uuid, uuid[]) from public, anon;
grant execute on function public.set_material_shares(uuid, uuid[]) to authenticated;

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger materials_updated_at before update on public.materials
  for each row execute function public.set_updated_at();
create trigger personal_tasks_updated_at before update on public.personal_tasks
  for each row execute function public.set_updated_at();
create trigger group_tasks_updated_at before update on public.group_tasks
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.terms enable row level security;
alter table public.courses enable row level security;
alter table public.course_meetings enable row level security;
alter table public.materials enable row level security;
alter table public.attachments enable row level security;
alter table public.tags enable row level security;
alter table public.material_tags enable row level security;
alter table public.study_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invitations enable row level security;
alter table public.material_group_shares enable row level security;
alter table public.personal_tasks enable row level security;
alter table public.group_tasks enable row level security;

create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid() or private.shares_active_group_with(id)
);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy terms_owner_all on public.terms for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy courses_owner_all on public.courses for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy course_meetings_owner_all on public.course_meetings for all to authenticated
  using (exists (select 1 from public.courses c where c.id = course_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.courses c where c.id = course_id and c.owner_id = auth.uid()));

create policy materials_read on public.materials for select to authenticated using (
  owner_id = auth.uid()
  or (
    status = 'active'
    and private.material_is_shared_with_active_member(id)
  )
);
create policy materials_insert_draft on public.materials for insert to authenticated
  with check (owner_id = auth.uid() and status = 'draft');
create policy materials_update_owner on public.materials for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy attachments_read on public.attachments for select to authenticated
  using (private.can_read_attachment(id));

create policy tags_read on public.tags for select to authenticated
  using (private.can_read_tag(id));
create policy tags_owner_insert on public.tags for insert to authenticated with check (owner_id = auth.uid());
create policy tags_owner_update on public.tags for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy tags_owner_delete on public.tags for delete to authenticated using (owner_id = auth.uid());

create policy material_tags_read on public.material_tags for select to authenticated
  using (private.can_read_material(material_id));
create policy material_tags_insert on public.material_tags for insert to authenticated with check (
  exists (select 1 from public.materials m where m.id = material_id and m.owner_id = auth.uid())
  and exists (select 1 from public.tags t where t.id = tag_id and t.owner_id = auth.uid())
);
create policy material_tags_delete on public.material_tags for delete to authenticated using (
  exists (select 1 from public.materials m where m.id = material_id and m.owner_id = auth.uid())
);

create policy study_groups_read on public.study_groups for select to authenticated
  using (private.is_active_group_member(id));
create policy study_groups_insert on public.study_groups for insert to authenticated
  with check (created_by = auth.uid());
create policy study_groups_update on public.study_groups for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());

create policy group_members_read on public.group_members for select to authenticated
  using (private.is_active_group_member(group_id));

create policy group_invitations_read on public.group_invitations for select to authenticated using (
  invitee_id = auth.uid() or private.is_group_creator(group_id)
);

create policy material_shares_read on public.material_group_shares for select to authenticated using (
  private.is_active_group_member(group_id) or private.is_material_owner(material_id)
);
create policy material_shares_insert on public.material_group_shares for insert to authenticated
  with check (
    exists (select 1 from public.materials m where m.id = material_id and m.owner_id = auth.uid() and m.status = 'active')
    and private.is_active_group_member(group_id)
  );
create policy material_shares_delete on public.material_group_shares for delete to authenticated using (
  exists (select 1 from public.materials m where m.id = material_id and m.owner_id = auth.uid())
);

create policy personal_tasks_owner_select on public.personal_tasks for select to authenticated
  using (owner_id = auth.uid());
create policy personal_tasks_owner_insert on public.personal_tasks for insert to authenticated
  with check (
    owner_id = auth.uid()
    and (source_material_id is null or private.can_read_material(source_material_id))
  );
create policy personal_tasks_owner_update on public.personal_tasks for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy personal_tasks_owner_delete on public.personal_tasks for delete to authenticated
  using (owner_id = auth.uid());

create policy group_tasks_read on public.group_tasks for select to authenticated
  using (private.is_active_group_member(group_id));
create policy group_tasks_insert on public.group_tasks for insert to authenticated
  with check (created_by = auth.uid() and private.is_active_group_member(group_id));
create policy group_tasks_update on public.group_tasks for update to authenticated
  using (
    private.is_active_group_member(group_id)
    and (created_by = auth.uid() or assignee_id = auth.uid())
  )
  with check (
    private.is_active_group_member(group_id)
    and (created_by = auth.uid() or assignee_id = auth.uid())
  );

revoke all on public.profiles, public.terms, public.courses, public.course_meetings,
  public.materials, public.attachments, public.tags, public.material_tags,
  public.study_groups, public.group_members, public.group_invitations,
  public.material_group_shares, public.personal_tasks, public.group_tasks
  from anon, authenticated;
grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;
grant select on public.terms to authenticated;
grant insert (name, starts_on, week_count), update (name, starts_on, week_count), delete on public.terms to authenticated;
grant select on public.courses to authenticated;
grant insert (term_id, name, course_code, instructor, location),
  update (name, course_code, instructor, location), delete on public.courses to authenticated;
grant select on public.course_meetings to authenticated;
grant insert (course_id, weekday, week_start, week_end, start_time, end_time, location),
  update (weekday, week_start, week_end, start_time, end_time, location), delete on public.course_meetings to authenticated;
grant select on public.materials to authenticated;
grant insert (term_id, course_id, title, body, description, source_url, week_number, material_type, due_at),
  update (term_id, course_id, title, body, description, source_url, week_number, material_type, due_at) on public.materials to authenticated;
grant select on public.attachments to authenticated;
grant select on public.tags to authenticated;
grant insert (name), update (name), delete on public.tags to authenticated;
grant select, insert, delete on public.material_tags to authenticated;
grant select on public.study_groups to authenticated;
grant insert (name, description), update (name, description) on public.study_groups to authenticated;
grant select on public.group_members to authenticated;
grant select on public.group_invitations to authenticated;
grant select on public.material_group_shares to authenticated;
grant insert (material_id, group_id), delete on public.material_group_shares to authenticated;
grant select on public.personal_tasks to authenticated;
grant insert (source_material_id, title, due_at), update (title, due_at, status), delete on public.personal_tasks to authenticated;
grant select on public.group_tasks to authenticated;
grant insert (group_id, source_material_id, title, due_at), update (title, due_at, status) on public.group_tasks to authenticated;

revoke all on function public.prepare_material_attachment(uuid, uuid, text, text, bigint) from public, anon;
revoke all on function public.finalize_material(uuid) from public, anon;
revoke all on function public.cancel_material_draft(uuid) from public, anon;
revoke all on function public.set_material_shares(uuid, uuid[]) from public, anon;

create policy material_files_insert_pending_draft on storage.objects
  for insert to authenticated with check (
    private.can_access_pending_draft_object(bucket_id, name)
  );
create policy material_files_select_pending_draft on storage.objects
  for select to authenticated using (
    private.can_access_pending_draft_object(bucket_id, name)
  );
create policy material_files_delete_pending_draft on storage.objects
  for delete to authenticated using (
    private.can_access_pending_draft_object(bucket_id, name)
  );
