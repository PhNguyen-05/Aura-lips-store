# Database migrations

## Unique cart per user

Before deploying the unique cart index, stop the API and take a database backup. Run the migration with the same `MONGO_DB_URL` used by the target environment:

```sh
npm run migrate:cart-index
```

The script merges duplicate carts by product and variant, then creates the unique `user_unique` index. It uses a MongoDB transaction. If a merged line exceeds the supported cart quantity of 99, it aborts without committing; resolve that user's duplicate cart data and rerun it. The API must be stopped during migration so cart writes do not race with consolidation.

The migration file only edits database state. It does not read or print environment variable values.
