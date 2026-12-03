<img width="1237" height="86" alt="image" src="https://github.com/user-attachments/assets/efcb2cc5-1a85-4480-b70a-9907767f03f9" />


This build previews the requested product price and inventory editing changes with fictional browser-local data. It never connects to your Supabase project. Do not upload this version to GitHub/Vercel. Production build is disabled, and the demo client refuses non-local or non-dev execution.

## Start in VS Code

Open the extracted `Stock-logger-main` folder (the one containing package.json). Run:

```sh
npm install
npm run dev
```

Open http://127.0.0.1:5174/ (use the exact address to keep demo data in the same browser origin). No .env file or Supabase setup needed.

| Role | Email | Password |
|---|---|---|
| Admin | admin@stocklogger.test | StockDemo123! |
| Cashier | cashier@stocklogger.test | StockDemo123! |

These credentials are intentionally fictional and work only in this isolated test build. The browser mock is not a real security boundary.

## What to test

1. Sign in as admin. Open Sales → Point of sale. Click the saved price (pencil) on Hex bolts M8; change it from 7.00 to 10.50 and save. Add it to the cart and check the unit price and totals. The price can also be edited from the cart by an admin.
2. Go to Inventory → Products → All Products. Find `Screwdrvier set`, click Edit product and correct the name to `Screwdriver set`. Refresh and check it persists. The SKU is fixed; this form intentionally does not change quantity or rack location.
3. Log out in Settings. Sign in as cashier. Both corrected values should still appear in the same browser. The catalog and cart display read-only prices, and inventory cards have no edit buttons.
4. Try a local checkout and stock movement; the test double simulates these operations using the saved product prices. No real sale or stock movement is created.
5. The mock supports product editing, reading catalog/other seeded tables, local checkout, local stock movement and basic delivery/audit record writes. User management, recovery, returns and other unrelated mutations are intentionally not simulated; test those against a separate real staging project if needed. The production app retains the existing implementations.
6. To reset the demo, clear this site's browser storage (127.0.0.1:5174) and refresh. Demo values persist only in that browser. Use the separate PRODUCTION ZIP for uploading.

For production, apply the included product-details SQL migration to a staging/live project as appropriate, then use the actual Supabase client and your existing credentials. Do not use the test login in production.
