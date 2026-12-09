-- Shared-password album access. Only the Edge Function's service role can access secrets.
alter table public.photo_projects add column if not exists password_protected boolean not null default false;

create table public.photo_album_passwords (
  project_id uuid primary key references public.photo_projects(id) on delete cascade,
  password_hash text not null,
  changed_at timestamptz not null default now()
);
create table public.photo_album_attempts (
  project_id uuid primary key references public.photo_projects(id) on delete cascade,
  window_start timestamptz not null default now(),
  attempts integer not null default 0
);
create table public.photo_album_sessions (
  token_hash bytea primary key,
  project_id uuid not null references public.photo_projects(id) on delete cascade,
  expires_at timestamptz not null
);
create index photo_album_sessions_project_idx on public.photo_album_sessions(project_id);
create index photo_album_sessions_expiry_idx on public.photo_album_sessions(expires_at);
alter table public.photo_album_passwords enable row level security;
alter table public.photo_album_attempts enable row level security;
alter table public.photo_album_sessions enable row level security;
revoke all on public.photo_album_passwords, public.photo_album_attempts, public.photo_album_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.photo_album_passwords, public.photo_album_attempts, public.photo_album_sessions to service_role;

-- An authenticated gallery administrator has a separate policy; anonymous users can only
-- read image metadata and request signed storage URLs for albums that are not protected.
alter policy public_images on public.photo_images using (
  exists (select 1 from public.photo_projects p
          where p.id = photo_images.project_id and p.published and not p.password_protected)
);
alter policy published_photo_files on storage.objects using (
  bucket_id = 'photography' and exists (
    select 1 from public.photo_images i join public.photo_projects p on p.id=i.project_id
    where i.path=objects.name and p.published and not p.password_protected
  )
);

create function public.photo_set_album_password(p_album uuid, p_password text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.photo_projects where id=p_album for update;
  if not found then return false; end if;
  if p_password is not null and (char_length(p_password)<8 or octet_length(p_password)>72) then
    raise exception 'Password must be 8 or more characters and at most 72 bytes';
  end if;
  if p_password is null then
    delete from public.photo_album_passwords where project_id=p_album;
  else
    insert into public.photo_album_passwords(project_id,password_hash)
    values(p_album,extensions.crypt(p_password,extensions.gen_salt('bf',12)))
    on conflict(project_id) do update set password_hash=excluded.password_hash,changed_at=now();
  end if;
  update public.photo_projects set password_protected=(p_password is not null) where id=p_album;
  delete from public.photo_album_sessions where project_id=p_album;
  delete from public.photo_album_attempts where project_id=p_album;
  return true;
end;
$$;

create function public.photo_unlock_album(p_album uuid, p_password text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  saved_hash text; attempts_so_far integer; generated_token text;
begin
  -- Serializing operations on the album ensures atomic rate limits and password changes.
  perform 1 from public.photo_projects
    where id=p_album and published and password_protected for update;
  if not found then return jsonb_build_object('status','unavailable'); end if;
  if p_password is null or char_length(p_password)<8 or octet_length(p_password)>72 then
    return jsonb_build_object('status','invalid');
  end if;
  insert into public.photo_album_attempts(project_id,window_start,attempts)
    values(p_album,now(),1)
    on conflict(project_id) do update set
      attempts=case when photo_album_attempts.window_start<=now()-interval '5 minutes' then 1
                    else least(photo_album_attempts.attempts+1,31) end,
      window_start=case when photo_album_attempts.window_start<=now()-interval '5 minutes' then now()
                        else photo_album_attempts.window_start end
    returning attempts into attempts_so_far;
  if attempts_so_far>30 then return jsonb_build_object('status','limited'); end if;
  select password_hash into saved_hash from public.photo_album_passwords where project_id=p_album;
  if saved_hash is null or extensions.crypt(p_password,saved_hash)<>saved_hash then
    return jsonb_build_object('status','invalid');
  end if;
  generated_token=encode(extensions.gen_random_bytes(32),'hex');
  delete from public.photo_album_sessions where expires_at<=now();
  insert into public.photo_album_sessions(token_hash,project_id,expires_at)
    values(extensions.digest(generated_token,'sha256'),p_album,now()+interval '1 hour');
  return jsonb_build_object('status','ok','token',generated_token);
end;
$$;

create function public.photo_validate_album_session(p_album uuid,p_token text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select case when p_token is null or length(p_token)<>64 then false else exists (
    select 1 from public.photo_album_sessions s join public.photo_projects p on p.id=s.project_id
    where s.token_hash=extensions.digest(p_token,'sha256') and s.project_id=p_album
      and s.expires_at>now() and p.published and p.password_protected
  ) end;
$$;

revoke all on function public.photo_set_album_password(uuid,text), public.photo_unlock_album(uuid,text), public.photo_validate_album_session(uuid,text) from public,anon,authenticated;
grant execute on function public.photo_set_album_password(uuid,text), public.photo_unlock_album(uuid,text), public.photo_validate_album_session(uuid,text) to service_role;
