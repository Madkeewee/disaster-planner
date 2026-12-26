# Harbour • NZ disaster planner

[Open Harbour](https://madkeewee.github.io/disaster-planner/) in Chrome or Safari. Choose Add to Home Screen, then open the installed copy online. Check the installation panel and test offline before relying on a saved copy. Print your plan.

## Notifications
[Subscribe to issue 1](https://github.com/Madkeewee/disaster-planner/issues/1) with a GitHub account. Enable subscribed activity email in GitHub and notifications in your mail app. Never put personal data in public issues. No web push.

## Coverage
GitHub Actions targets four checks an hour. Civil Defence and MetService RSS entries may include expired notices or cancellations. NCSC homepage advisories are a selection. GeoNet MMI 3+ results cover the past day within approximately 150 km of Christchurch or magnitude 5+ nationwide. Only M5+ quake entries qualify for thread notifications. No predictions or guaranteed delivery. Other resource links require manual checks. Follow official instructions and emergency alerts.

## Maintenance
Update main to publish the site. The monitor writes bulletins.json and the browser polls raw main every five minutes while running. Check Actions for failed or delayed jobs. The owner can manually run NZ bulletin checks. A source failure must never be treated as an all-clear.

Private checklist, contacts and notes use local browser storage. No account sync. Use a trusted device. Clearing storage erases entries. Keep private material out of the repo.

## Private family sync setup
The optional integration is unconfigured until the owner creates a Supabase project.
1. Create a shared email/password Auth user in Supabase with a strong password. Disable public sign-ups in Auth settings. Copy the user's UUID.
2. Run supabase-setup.sql in the SQL editor, then insert the UUID into public.family_members as administrator.
3. Set projectUrl and publishableKey in family-config.js using the project URL and publishable (or anon) key. Never commit service_role keys or passwords.
4. Open My People, sign in with the shared email and password, then save or load the family copy. Sync is manual with conflict checks. Offline edits stay local until saved online.
5. Use a trusted phone. Remembered sessions and local contacts are stored in browser storage. Signing out leaves local contacts available. Clear site data on shared or lost devices and rotate credentials if compromised.

## Notifications
Per-device filters and mute control in-app notices. GitHub issue email subscriptions operate separately and cannot be filtered by these switches. Direct background Web Push requires a push subscription service, VAPID keys, secure server-side dispatch and device permission. It is unconfigured. Keep official NZ Emergency Mobile Alerts enabled.
