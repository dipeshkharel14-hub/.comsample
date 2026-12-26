-- Run once in the Supabase SQL editor.
begin;
create type app_role as enum ('admin','guest');
create type visibility as enum ('draft','public','guest','admin');

create table profiles (id uuid primary key references auth.users on delete cascade, display_name text, avatar_url text);
create table user_roles (user_id uuid primary key references auth.users on delete cascade, role app_role not null);

create function is_admin() returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.user_roles where user_id=auth.uid() and role='admin') $$;
create function can_see(v public.visibility) returns boolean language sql stable security definer set search_path='' as
$$ select v='public' or public.is_admin() or (v='guest' and exists(select 1 from public.user_roles where user_id=auth.uid())) $$;

create table projects (name text not null, description text, url text, image_url text, category text, technologies text[] default '{}');
create table blog_categories (name text not null, slug text unique not null);
create table blog_posts (title text not null, slug text unique not null, excerpt text, body_html text, link text, cover_url text,
  tags text[] default '{}', published_at date, seo_title text, seo_description text);
create table gallery_albums (title text not null, description text);
create table gallery_images (title text, description text, alt text, place text, taken_on text, image_url text not null, collection text);
create table artworks (title text, description text, image_url text not null, category text, made_on date);
create table music_tracks (title text not null, artist text, description text, audio_url text, cover_url text);
create table videos (title text not null, description text, video_url text, thumbnail_url text, category text, published_on text);
create table written_works (title text not null, description text, tag text, cover_url text, file_url text);
create table certificates (title text not null, issuer text, description text, image_url text, issued_on date, verify_url text);
create table social_links (platform text not null, url text not null);
create table navigation_items (label text not null, href text not null, location text default 'header');
create table website_settings (key text unique not null, value jsonb not null);
create table blog_comments (body text not null check (length(body)<=2000), author_name text);
create table blog_reactions (reaction text not null);

do $$ declare t text; begin
  foreach t in array array['projects','blog_categories','blog_posts','gallery_albums','gallery_images','artworks','music_tracks',
    'videos','written_works','certificates','social_links','navigation_items','website_settings','blog_comments','blog_reactions'] loop
    execute format('alter table %I add id uuid primary key default gen_random_uuid(), add legacy_id text unique,
      add visibility public.visibility not null default ''draft'', add sort_order int not null default 0,
      add featured boolean not null default false, add created_at timestamptz not null default now(),
      add updated_at timestamptz not null default now()', t);
    execute format('create index on %I (visibility, sort_order)', t);
    execute format('alter table %I enable row level security', t);
    execute format('create policy read on %I for select using (public.can_see(visibility))', t);
    execute format('create policy admin_all on %I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('grant select on %I to anon, authenticated', t);
    execute format('grant insert, update, delete on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
end $$;

alter table blog_posts add category_id uuid references blog_categories on delete set null;
alter table gallery_images add album_id uuid references gallery_albums on delete set null;
alter table blog_comments add post_id uuid not null references blog_posts on delete cascade;
alter table blog_reactions add post_id uuid not null references blog_posts on delete cascade, add user_id uuid references auth.users on delete cascade, add unique(post_id,user_id);

create table contact_messages (id uuid primary key default gen_random_uuid(), name text, email text, message text not null, created_at timestamptz default now());
create table activity_logs (id bigint generated always as identity primary key, actor uuid, action text, table_name text, row_id uuid, created_at timestamptz default now());

create function touch() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create function log_change() returns trigger language plpgsql security definer set search_path='' as
$$ begin insert into public.activity_logs(actor,action,table_name,row_id)
  values(auth.uid(),tg_op,tg_table_name,case when tg_op='DELETE' then old.id else new.id end); return null; end $$;
do $$ declare t text; begin
  for t in select table_name from information_schema.columns where table_schema='public' and column_name='updated_at' loop
    execute format('create trigger touch before update on %I for each row execute function public.touch()', t);
    execute format('create trigger log after insert or update or delete on %I for each row execute function public.log_change()', t);
  end loop;
end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','user_roles','contact_messages','activity_logs'] loop
    execute format('alter table %I enable row level security', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
    execute format('grant all on %I to service_role', t);
    execute format('create policy admin_all on %I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;
create policy own on user_roles for select to authenticated using (user_id=auth.uid());
create policy own on profiles for select to authenticated using (id=auth.uid());
commit;
