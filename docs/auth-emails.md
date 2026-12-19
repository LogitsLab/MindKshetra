# Auth emails (Supabase)

Sign-in and account emails are sent by Supabase Auth. Without custom templates
and SMTP they arrive as "Supabase Auth <noreply@mail.app.supabase.io>" with a
plain stock body. The branded templates live here; Supabase does not read
them from the repo, so they are pasted into the project by hand.

Project: **MindKshetra-prod** `bpxszivjvexmqznnshlx` — the only project since
MindKshetra-dev was retired on 2026-12-16.

## Templates (English)

Dashboard → Authentication → Emails → Templates. Paste each file into the
matching template's body and set its subject.

| Template | File | Subject |
|---|---|---|
| Confirmation | `supabase/templates/confirmation.html` | Confirm your email for MindKshetra |
| Magic Link | `supabase/templates/magic_link.html` | Your MindKshetra sign-in link |
| Email Change | `supabase/templates/email_change.html` | Confirm your new email for MindKshetra |
| Recovery | `supabase/templates/recovery.html` | Reset your MindKshetra password |
| Invite | `supabase/templates/invite.html` | You’re invited to MindKshetra |
| Reauthentication | `supabase/templates/reauthentication.html` | Your MindKshetra verification code |

All link templates use `{{ .ConfirmationURL }}`, which keeps the PKCE flow
the app already uses (`/auth/callback?code=…`). Reauthentication uses
`{{ .Token }}`. The logo loads from `https://mindkshetra.in/brand/mark.png`.

## Sender (custom SMTP)

Dashboard → Authentication → Emails → SMTP Settings → Enable custom SMTP:

- Sender email: `hello@mindkshetra.in` (any address on a Resend-verified domain)
- Sender name: `MindKshetra`
- Host `smtp.resend.com`, port `465`, username `resend`
- Password: a Resend API key with sending access

The sending domain must be verified in Resend first (DNS records from
Resend → Domains). Supabase's built-in sender is for testing only: it is
heavily rate-limited and only delivers to the project's team members, so
real sign-ins need custom SMTP.
