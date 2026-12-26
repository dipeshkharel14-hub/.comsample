-- Allows only ONE guest. To add more later: drop index one_guest;
create unique index one_guest on public.user_roles(role) where role='guest';
