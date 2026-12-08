# Admin account setup

Admin credentials are intentionally not hardcoded in the repository.

1. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and a unique `ADMIN_PASSWORD` of at least 12 characters in `backend/.env`.
2. From the `backend` directory, run `npm run admin:create`.
3. Sign in through `/login`; admin accounts open `/admin/dashboard`.

The setup command creates a verified admin only when that email is unused. It never changes an existing customer's role or resets an existing admin password.

The admin console is available at `/admin` and includes dashboard, products, orders, users, reviews, and the admin profile.
