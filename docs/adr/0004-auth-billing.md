# Supabase Auth and Stripe to start

Sign-in uses Supabase Auth (already the data store, magic link and Google). Payments use Stripe. WorkOS replaces or
fronts Supabase Auth when a Guide brokerage asks for SSO. Both are swappable behind one module each; neither is in the
static apps' build (there is none), only in the hosted API.
