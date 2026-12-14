import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');

test('Dirty Dozen & Eight Pillars structural verification in firestore.rules', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);

  // Check all 22 requested collections + staffInvites are explicitly matched
  const collections = [
    'users',
    'customerProfiles',
    'addresses',
    'serviceAreas',
    'internetPlans',
    'subscriptions',
    'connectionRequests',
    'cctvRequests',
    'tickets',
    'ticketMessages',
    'appointments',
    'technicianJobs',
    'productCategories',
    'products',
    'inventoryTransactions',
    'carts',
    'orders',
    'invoices',
    'payments',
    'notifications',
    'settings',
    'auditLogs',
    'staffInvites',
  ];

  for (const col of collections) {
    assert.ok(
      rulesText.includes(`match /${col}/{`),
      `Missing match block for collection ${col}`
    );
  }

  // Dirty Dozen checks
  // 1 & 2. Self-privilege escalation / role mutation blocked
  assert.ok(rulesText.includes("incoming().role == 'customer'"));
  assert.ok(rulesText.includes("incoming().role == existing().role"));
  // 3. Shadow field injection blocked with hasOnly
  assert.ok(rulesText.includes('keys().hasOnly('));
  // 5. No blanket list on PII
  assert.ok(!/match \/orders[\s\S]*allow list: if isSignedIn\(\)/.test(rulesText));
  // 7. Verified email gate
  assert.ok(rulesText.includes('request.auth.token.email_verified == true'));
  // 8. Temporal integrity
  assert.ok(rulesText.includes('incoming().createdAt == request.time'));
  assert.ok(rulesText.includes('incoming().updatedAt == request.time'));
  // 10. Terminal state locking on technicianJobs
  assert.ok(rulesText.includes("!(existing().status in ['completed', 'cancelled'])"));
  // 11. Path variable ID poisoning guard
  assert.ok(rulesText.includes('isValidId('));
});
