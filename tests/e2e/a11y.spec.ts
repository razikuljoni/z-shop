import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const routes = [
  '/',
  '/search?q=headphones',
  '/category/gaming-and-vr',
  '/products/novakey-wireless-mechanical-keyboard-with-gasket-mount-and-oled-display',
  '/track',
  '/about',
  '/cart',
  '/checkout',
];

test('axe reports no critical or serious violations', async ({ page }) => {
  for (const route of routes) {
    await page.goto(route, { waitUntil: 'load' });
    await page.waitForTimeout(500);
    const results = await new AxeBuilder({ page }).analyze();
    const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(blocking, `${route}: ${blocking.map((v) => v.id).join(', ')}`).toEqual([]);
  }
});
