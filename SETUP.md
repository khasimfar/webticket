# Anam Networks Service Portal — Setup & Configuration Guide

## 1. Firebase Console Auth Providers
1. Open your Firebase Console project (`gen-lang-client-0205015534`).
2. Go to **Authentication -> Sign-in method**.
3. Enable **Email/Password** (required for customer email registration, password reset, and admin technician account creation).
4. Enable **Google** (required for Google Sign-In).

## 2. Admin Bootstrap & Sample Seed Data
1. Register or sign in with `admin@anamnetworks.com` (and verify the email if using Email/Password).
2. `firestore.rules` automatically authorizes `admin@anamnetworks.com` as the bootstrap Admin.
3. Open **Admin Console -> Overview** and click **Seed Sample Catalog to Firestore** to populate sample Service Areas, Internet Plans, Product Categories, 12 Hardware SKUs, and Company Settings.

## 3. Optional External Integrations
- **Fast2SMS India SMS Gateway**: Set `FAST2SMS_API_KEY` (and optional `FAST2SMS_SENDER_ID` + `FAST2SMS_ENTITY_ID` for TRAI DLT templates) in server environment Secrets. Manage status and dispatch SMS alerts from **Admin Console -> Settings, CSV & Audit**.
- **Firebase Cloud Messaging (Browser Push)**: Set `VITE_FIREBASE_VAPID_KEY` from Firebase Console -> Project Settings -> Cloud Messaging -> Web Push certificates.
- **Indian Payment Gateway (Razorpay)**: Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in server environment variables. Manual UPI reference & receipt upload works out-of-the-box without external gateway credentials.
- **Firebase Storage Rules**: Deploy `storage.rules` alongside your bucket (`gen-lang-client-0205015534.firebasestorage.app`).

## 4. Verification Commands
- Unit & Rules Tests: `npx --yes tsx --test src/utils/billing.test.ts src/utils/fast2sms.test.ts firestore.rules.test.ts`
- Rules Security Lint: `npx eslint firestore.rules`
- TypeScript Check & Build: `npm run lint && npm run build`

## 5. Publishing on Custom Domain (`https://www.anamnetworks.com`)
1. **Deploy the Application**: Deploy to Cloud Run (`npm run build && npm run start` on port `3000`) via AI Studio Deploy/Publish or Google Cloud CLI, with `APP_URL=https://www.anamnetworks.com` and your server Secrets (`FAST2SMS_API_KEY`, etc.).
2. **Map Custom Domain in Cloud Run**: Open **Google Cloud Console -> Cloud Run -> Integrations / Domain Mappings**, map `www.anamnetworks.com` (and optionally `anamnetworks.com`), and copy the DNS `CNAME` / `A` records shown.
3. **Update DNS at Your Registrar**: Add the `CNAME` record for `www` pointing to the target provided by Google Cloud (for Cloud Run domain mappings, typically `ghs.googlehosted.com.`) and wait for managed SSL provisioning.
4. **Authorize Domain in Firebase Auth**: Open **Firebase Console -> Authentication -> Settings -> Authorized domains** and add `www.anamnetworks.com` and `anamnetworks.com` so Google Sign-In and verification links work on your custom domain.
