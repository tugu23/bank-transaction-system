This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Customer and admin access

Before starting the updated app, select the development MySQL database in MySQL
Workbench and run `backend/migrations/20261217_add_customer_admin_roles.sql`
once. This migration adds customer names, phone numbers, and roles; it promotes
`testuser` to admin and leaves other users as customers. Do not run it a second
time because it adds columns and an index.

Customers see only their own accounts and transactions. Admins can view all
customers, accounts, and transactions. Customer transfers are limited to
accounts they own; recipient accounts can be searched by name, username, or
phone number.

After applying the migration, restart the backend and sign in again so the
session receives the user's updated role. To test a customer account, set a
known password for that username with `npm run reset-password` from `backend`.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
