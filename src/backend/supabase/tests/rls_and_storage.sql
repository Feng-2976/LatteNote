begin;

select plan(31);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('10000000-0000-4000-8000-000000000001', 'owner@example.test', '{"display_name":"Owner"}'),
  ('10000000-0000-4000-8000-000000000002', 'member@example.test', '{"display_name":"Member"}'),
  ('10000000-0000-4000-8000-000000000003', 'outsider@example.test', '{"display_name":"Outsider"}'),
  ('10000000-0000-4000-8000-000000000004', 'dual@example.test', '{"display_name":"Dual"}');

insert into public.terms (id, owner_id, name, starts_on, week_count)
values ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Term', current_date, 16);

insert into public.materials (id, owner_id, term_id, title, body, status)
values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Shared', 'text', 'active'),
  ('30000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Private', 'text', 'active'),
  ('30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'Draft', null, 'draft');

insert into public.study_groups (id, created_by, name)
values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Study group A'),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Study group B');
insert into public.group_members (group_id, user_id, role, status)
values
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'member', 'active'),
  ('40000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000004', 'member', 'active'),
  ('40000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'member', 'active');
insert into public.material_group_shares (material_id, group_id)
values ('30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001');
insert into public.attachments (id, material_id, storage_path, file_name, mime_type, size_bytes, status)
values
  ('50000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001/30000000-0000-4000-8000-000000000001/50000000-0000-4000-8000-000000000001', 'ready.pdf', 'application/pdf', 10, 'ready'),
  ('50000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001/30000000-0000-4000-8000-000000000003/50000000-0000-4000-8000-000000000002', 'draft-pending.pdf', 'application/pdf', 10, 'pending'),
  ('50000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001/30000000-0000-4000-8000-000000000001/50000000-0000-4000-8000-000000000003', 'shared-pending.pdf', 'application/pdf', 10, 'pending');
insert into public.personal_tasks (id, owner_id, title)
values ('60000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Private task');
insert into public.personal_tasks (id, owner_id, source_material_id, title)
values (
  '60000000-0000-4000-8000-000000000002',
  '10000000-0000-4000-8000-000000000002',
  '30000000-0000-4000-8000-000000000001',
  'Member task from shared material'
);
insert into public.tags (id, owner_id, name)
values ('70000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'Lecture');
insert into public.material_tags (material_id, tag_id)
values ('30000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001');

select ok(not has_table_privilege('anon', 'public.materials', 'select'), 'anonymous role has no material SELECT grant');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select is((select count(*)::integer from public.materials), 3, 'owner reads own private, shared, and draft materials');
select is((select count(*)::integer from public.attachments), 3, 'owner sees own ready and pending attachments');
select is((select count(*)::integer from public.personal_tasks), 1, 'owner reads own personal task');
with inserted as (
  insert into public.materials (title, body)
  values ('Returning draft', 'body')
  returning owner_id
)
select is(
  (select count(*)::integer from inserted where owner_id = '10000000-0000-4000-8000-000000000001'),
  1,
  'owner can insert a draft and read its RETURNING row'
);
select is(
  (
    select id
    from public.prepare_material_attachment(
      '30000000-0000-4000-8000-000000000003',
      '50000000-0000-4000-8000-000000000002',
      'draft-pending.pdf',
      'application/pdf',
      10
    )
  ),
  '50000000-0000-4000-8000-000000000002'::uuid,
  'repeated attachment preparation with the same payload returns the original row'
);
select throws_ok(
  $$
    select *
    from public.prepare_material_attachment(
      '30000000-0000-4000-8000-000000000003',
      '50000000-0000-4000-8000-000000000009',
      'archive.zip',
      'application/zip',
      10
    )
  $$,
  '23514',
  'attachment type or size is not allowed',
  'disallowed attachment type is rejected'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.materials), 1, 'current target-group member reads shared active material');
select is((select count(*)::integer from public.attachments), 1, 'member reads ready attachment on shared active material');
select is((select count(*)::integer from public.personal_tasks), 1, 'member reads only their own personal task');
select is(
  (select count(*)::integer from public.personal_tasks where owner_id = '10000000-0000-4000-8000-000000000001'),
  0,
  'member cannot read another user personal task'
);
select is((select count(*)::integer from public.tags), 1, 'member reads tags attached to a shared active material');
select is((select count(*)::integer from public.material_tags), 1, 'member reads shared material tag links');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select is((select count(*)::integer from public.materials), 1, 'member of either shared group reads the active material');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000003', true);
select is((select count(*)::integer from public.materials), 0, 'unrelated user cannot read shared material');
select is((select count(*)::integer from public.attachments), 0, 'unrelated user cannot read attachments');
select is((select count(*)::integer from public.tags), 0, 'unrelated user cannot read material tags');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select is(
  (select count(*)::integer from public.set_material_shares(
    '30000000-0000-4000-8000-000000000001',
    array[
      '40000000-0000-4000-8000-000000000001'::uuid,
      '40000000-0000-4000-8000-000000000002'::uuid
    ]
  )),
  2,
  'owner can set two active share targets'
);
select is(
  (select count(*)::integer from public.set_material_shares(
    '30000000-0000-4000-8000-000000000001',
    array['40000000-0000-4000-8000-000000000002'::uuid]
  )),
  1,
  'owner can revoke exactly one of two share targets'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.materials), 0, 'revoked group member loses access');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select is((select count(*)::integer from public.materials), 1, 'dual-group member retains access through the remaining group');
select is((select count(*)::integer from public.attachments), 1, 'dual-group member retains ready attachment access');
select is((select count(*)::integer from public.tags), 1, 'dual-group member retains shared tag access');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select is(
  (select count(*)::integer from public.set_material_shares(
    '30000000-0000-4000-8000-000000000001',
    array[]::uuid[]
  )),
  0,
  'empty target set restores private visibility'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000004', true);
select is((select count(*)::integer from public.materials), 0, 'last group revocation removes dual-group member access');

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
update public.personal_tasks
set status = 'completed'
where id = '60000000-0000-4000-8000-000000000002';
select is(
  (select status from public.personal_tasks where id = '60000000-0000-4000-8000-000000000002'),
  'completed',
  'personal task remains editable after its source material is no longer readable'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);

insert into public.material_group_shares (material_id, group_id)
values ('30000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001');
update public.group_members set status = 'inactive'
where group_id = '40000000-0000-4000-8000-000000000001'
  and user_id = '10000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select is((select count(*)::integer from public.materials), 0, 'inactive member loses access despite retained share');
select is((select count(*)::integer from public.attachments), 0, 'inactive member loses attachment access');
reset role;
select set_config('request.jwt.claim.sub', '', true);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select is(
  (public.cancel_material_draft('30000000-0000-4000-8000-000000000003') ->> 'attachment_count')::integer,
  1,
  'owner can cancel a draft after all attachment objects are absent'
);
select is(
  (select count(*)::integer from public.materials where id = '30000000-0000-4000-8000-000000000003'),
  0,
  'cancelling a draft removes its metadata'
);
select throws_ok(
  $$
    select public.cancel_material_draft('30000000-0000-4000-8000-000000000001')
  $$,
  '42501',
  'draft unavailable',
  'published material cannot be cancelled as a draft'
);

select * from finish();
rollback;
