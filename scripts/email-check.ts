import assert from 'node:assert/strict';
import { config } from 'dotenv';

config({ path: '.env.local', quiet: true });

async function main() {
  const { buildOrderPlacedEmail, emailConfigured, sendEmail } = await import('../lib/email');
  const { formatBdt } = await import('../lib/money');

  let step = 0;
  const check = (label: string) => console.log(`${++step}. ${label}`);

  const email = buildOrderPlacedEmail({
    orderNumber: 'ZS-CHECK-1',
    total: 12000,
    discount: 0,
    deliveryCharge: 6000,
    subtotal: 6000,
    items: [{ title: 'Check <Item>', variantName: null, quantity: 1, lineTotal: 6000 }],
    shippingName: 'Check <User>',
    shippingCity: 'Dhaka',
  });
  assert.ok(email.subject.includes('ZS-CHECK-1'));
  assert.ok(!email.html.includes('Check <Item>'), 'item title must be escaped in HTML');
  assert.ok(email.html.includes('Check &lt;Item&gt;'));
  assert.ok(email.text.includes(formatBdt(12000)));
  check('builders escape HTML and format totals');

  const configured = emailConfigured();
  const probe = await sendEmail({ to: 'probe@example.com', ...email });
  console.log(`   emailConfigured=${configured} probe=${JSON.stringify(probe)}`);
  if (!configured) {
    assert.deepEqual(probe, { sent: false, reason: 'not-configured' });
    check('without Resend keys, sending is a safe no-op');
  } else {
    check('Resend keys present (probe result above; send a real test via EMAIL_CHECK_TO)');
    const to = process.env.EMAIL_CHECK_TO;
    if (to) {
      const real = await sendEmail({ to, ...email });
      console.log(`   test send to EMAIL_CHECK_TO: ${JSON.stringify(real)}`);
      assert.equal(real.sent, true);
      check('test email sent');
    } else {
      check('EMAIL_CHECK_TO unset — skipped live send');
    }
  }

  console.log('\nemail check passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
