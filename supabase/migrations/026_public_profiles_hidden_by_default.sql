-- A public profile is opt-in: new rows start hidden.
--
-- 013 defaulted is_public to true, and the account page's switch started on,
-- so saving a handle published the page unless the person noticed the switch.
-- The app now sends is_public explicitly and starts the switch off; this
-- default is the backstop for any insert that omits it.
--
-- Existing rows keep their stored value. This changes the default only.

alter table public_profiles alter column is_public set default false;
