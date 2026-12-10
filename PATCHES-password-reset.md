# Password reset: one edit to an existing file, one setting in Supabase

## 1. src/App.jsx

Add with the other imports:

    import ResetPassword from './pages/ResetPassword'

Add with the other routes:

    <Route path="/reset-password" element={<ResetPassword />} />

## 2. Supabase (Authentication, URL Configuration, Redirect URLs)

Add each address the site runs on, with /reset-password on the end:

    https://YOUR-LIVE-DOMAIN/reset-password
    http://localhost:5173/reset-password

For Vercel preview deployments you can add a wildcard such as:

    https://*-YOUR-TEAM.vercel.app/reset-password

Without this, the link in the email lands on your Site URL instead and the reset page never opens.

## 3. Email delivery

Reset emails go through the same email service as sign-up confirmations. Supabase's built-in
sender only delivers to your own team members, so set up custom SMTP (Authentication, Emails,
SMTP Settings) before real visitors can use "Forgot your password?".
