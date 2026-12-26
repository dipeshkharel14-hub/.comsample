# Setup
1. Create a Supabase project. In the SQL editor run the 001, 002 and 003 .sql files in supabase/ in order.
2. Authentication: turn OFF public sign-ups, add your admin user and ONE guest user, then run:
   insert into user_roles select id,'admin' from auth.users where email='YOUR_EMAIL';
   insert into user_roles select id,'guest' from auth.users where email='GUEST_EMAIL';
3. Put the project URL and anon key in config.js.
4. Import content: npm i @supabase/supabase-js, set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY, run: node supabase/seed.js path/to/your-old-index.html
5. Admin panel: /admin.html

Visibility: public = everyone, guest = guest + admin (locked), admin = only you, draft = hidden.
Upload a file AFTER choosing visibility; changing visibility later does not move the file.
A public-media file stays reachable by its link even if the item is later hidden.
