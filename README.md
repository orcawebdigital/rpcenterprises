# RPC Enterprises – one Node.js app (website + API + admin)

    server.js      start file
    src/, sql/     backend
    frontend/src/  website source (edit here)
    public/        built website (auto, do not edit)

## Hostinger
1. hPanel > Databases > MySQL: create database and user.
2. Websites > Add website > Node.js app: upload this zip. Entry file `server.js`, install `npm install`, start `npm start`.
3. Add environment variables from `.env.example` (DB_HOST=localhost, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD ...).
4. Once, run `npm run db:setup` (SSH). Without SSH, import `sql/schema.sql` in phpMyAdmin (admin account still needs db:setup).
5. Check `/api/health`, `/`, `/admin/login.html`.

After editing frontend/src run `npm run build` (or redeploy).
