import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFast2SmsPayload,
  normalizeIndianMobile10,
  parseIndianPhoneList,
  renderSmsTemplate,
} from './fast2sms.ts';

test('normalizeIndianMobile10 normalizes Indian prefixes and rejects invalid numbers', () => {
  assert.equal(normalizeIndianMobile10('+91 98204-11220'), '9820411220');
  assert.equal(normalizeIndianMobile10('09820411220'), '9820411220');
  assert.equal(normalizeIndianMobile10('919820411220'), '9820411220');
  assert.equal(normalizeIndianMobile10('7890123456'), '7890123456');
  assert.equal(normalizeIndianMobile10('1234567890'), null);
  assert.equal(normalizeIndianMobile10('98204'), null);
});

test('parseIndianPhoneList deduplicates valid mobiles and reports invalid tokens', () => {
  const parsed = parseIndianPhoneList('+91 98204 11220, 9820411220, 5551234, 8879012345');
  assert.deepEqual(parsed.valid, ['9820411220', '8879012345']);
  assert.deepEqual(parsed.invalid, ['5551234']);
});

test('buildFast2SmsPayload builds Quick SMS and DLT payloads with strict validation', () => {
  const qPayload = buildFast2SmsPayload({
    route: 'q',
    numbers: ['+91 9820411220', '9820411220'],
    message: 'Anam Networks fiber connection activated.',
  });
  assert.equal(qPayload.route, 'q');
  assert.equal(qPayload.numbers, '9820411220');
  assert.equal(qPayload.language, 'english');

  const dltPayload = buildFast2SmsPayload({
    route: 'dlt',
    numbers: ['9820411220'],
    message: '',
    senderId: 'anmnet',
    entityId: '1701159000000000001',
    templateId: '165432',
    variablesValues: 'ANM-FIB-01|100 Mbps',
  });
  assert.equal(dltPayload.route, 'dlt');
  assert.equal(dltPayload.sender_id, 'ANMNET');
  assert.equal(dltPayload.message, '165432');
  assert.equal(dltPayload.variables_values, 'ANM-FIB-01|100 Mbps');

  assert.throws(() =>
    buildFast2SmsPayload({
      route: 'q',
      numbers: ['12345'],
      message: 'Valid text',
    })
  );
  assert.throws(() =>
    buildFast2SmsPayload({
      route: 'q',
      numbers: ['9820411220'],
      message: 'Hi',
    })
  );
});

test('renderSmsTemplate substitutes customer variables cleanly', () => {
  const msg = renderSmsTemplate('connection_activated', {
    code: 'ANM-FIB-99',
    plan: 'Anam Fiber Home 100',
  });
  assert.match(msg, /ANM-FIB-99/);
  assert.match(msg, /Anam Fiber Home 100/);
});
