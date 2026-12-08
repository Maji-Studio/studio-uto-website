# Production 1Password references. ./scripts/setup-infra.sh writes the server's
# /srv/studio-uto/shared/.env from this file with `op inject`.
DATABASE_URI="op://Environment Variables/studio-uto-website env production/DATABASE_URI"
PAYLOAD_SECRET="op://Environment Variables/studio-uto-website env production/PAYLOAD_SECRET"
NEXT_PUBLIC_SERVER_URL="op://Environment Variables/studio-uto-website env production/NEXT_PUBLIC_SERVER_URL"
MEDIA_DIR="op://Environment Variables/studio-uto-website env production/MEDIA_DIR"
RESEND_API_KEY="op://Environment Variables/studio-uto-website env production/RESEND_API_KEY"
EMAIL_FROM_ADDRESS="op://Environment Variables/studio-uto-website env production/EMAIL_FROM_ADDRESS"
EMAIL_FROM_NAME="op://Environment Variables/studio-uto-website env production/EMAIL_FROM_NAME"

# Optional Google Workspace sign-in for the CMS. Set all three to enable it.
GOOGLE_CLIENT_ID="op://Environment Variables/studio-uto-website env production/GOOGLE_CLIENT_ID"
GOOGLE_CLIENT_SECRET="op://Environment Variables/studio-uto-website env production/GOOGLE_CLIENT_SECRET"
AUTH_GOOGLE_WORKSPACE_DOMAIN="op://Environment Variables/studio-uto-website env production/AUTH_GOOGLE_WORKSPACE_DOMAIN"

# Optional contact form verification.
TURNSTILE_SITE_KEY="op://Environment Variables/studio-uto-website env production/TURNSTILE_SITE_KEY"
TURNSTILE_SECRET_KEY="op://Environment Variables/studio-uto-website env production/TURNSTILE_SECRET_KEY"
