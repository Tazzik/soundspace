SoundSpace Auth Step

Files in this archive are intended to be copied into the root of the existing
SoundSpace project, preserving the folder structure and replacing files with
the same paths.

1. Copy the contents of this archive into the project root.
2. In Supabase SQL Editor, run supabase/migrations/202612180001_profiles.sql.
3. In Supabase Authentication > URL Configuration, add your Codespaces
   browser origin followed by /** to Redirect URLs. Example:
   https://YOUR-CODESPACE-3000.app.github.dev/**
   Also add http://localhost:3000/** for local development if needed.
4. Check .env.local in the project root has:
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
5. Restart the dev server: Ctrl+C, then npm run dev.
6. Open /login, register, confirm the email, and then sign in.
7. Open /account and test sign out.

Never commit .env.local or share your Supabase Secret key.
