const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

test('異なる入力値の計算過程を比較', async t => {
    const base = process.env.LESSON_URL || 'http://127.0.0.1:19021/';
    const browser = await chromium.launch();
    const p = await browser.newPage({viewport:{width:390,height:844}});
    const errors = [];
    p.on('pageerror',error=>errors.push(error.message));
    t.after(async()=>{ await browser.close(); assert.deepEqual(errors,[]); });
    p.setDefaultTimeout(12000);
    await p.goto(base);
    await p.goto(base+'base-conversion.html');
    await p.click('[data-tab=converter]');
    await p.fill('#input-value','13');
    await p.click('#convert-base-btn');
    await p.getByRole('button',{name:'この計算を残して比べる'}).click();
    const record = p.locator('#conversion-result + div details');
    assert.match(await record.innerText(),/1101/);
    await p.fill('#input-value','16');
    assert.ok(!await p.isVisible('#conversion-result'));
    await p.click('#convert-base-btn');
    assert.match(await p.innerText('#conversion-result'),/10000/);
    assert.match(await record.innerText(),/1101/);
    await record.getByRole('button').click();
    assert.ok(!await record.isVisible());
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);
});
