const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const playwright = require('playwright');

let browser;
before(async () => { browser = await playwright[process.env.ENGINE || 'chromium'].launch(); });
after(async () => { await browser?.close(); });

async function open(t, name, tab, width = 390) {
    const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 720 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    t.after(async () => {
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        await page.close();
        assert.deepEqual(errors, []);
    });
    await page.goto(new URL(name + '.html', process.env.BASE_URL || 'http://127.0.0.1:19021/').href);
    await page.click('[data-tab=' + tab + ']');
    return page;
}

test('15を残し、16の余りを逆に書いたら、解答を見る前に直せる', async t => {
    const p = await open(t, 'base-conversion', 'converter');
    await p.fill('#input-value', '15');
    await p.press('#input-value', 'Enter');
    await p.getByRole('button', { name: 'この計算を残して比べる' }).click();
    const saved = p.locator('#conversion-result + div details');
    assert.ok(await saved.locator('sup').count() > 0, '残した式で指数を保持する');
    await p.fill('#input-value', '16');
    await p.fill('#base-guess', '00001');
    await p.press('#base-guess', 'Enter');
    assert.ok(await p.isHidden('#conversion-result'));
    assert.match(await p.innerText('#base-feedback'), /右から1桁目.*余り/);
    assert.match(await saved.innerText(), /1111/);
    await p.fill('#base-guess', '0000');
    await p.press('#base-guess', 'Enter');
    assert.match(await p.innerText('#base-feedback'), /16の位/);
    await p.fill('#base-guess', '10000');
    await p.press('#base-guess', 'Enter');
    assert.match(await p.innerText('#base-feedback'), /一致.*余り.*説明/);
    assert.match(await p.innerText('#conversion-result'), /繰り上が/);
    assert.deepEqual(await p.locator('#step2-base .division-digit').allTextContents(), ['0','0','0','0','1']);
    assert.match(await p.innerText('#final-base-result'), /10000/);
    await saved.getByRole('button').click();
    assert.ok(await saved.isHidden());
    assert.doesNotMatch(await p.innerText('#conversion-result'), /1111/);
});

test('8ビットで予想した桁、符号付きの範囲、9桁目を別々に確かめる', async t => {
    const p = await open(t, 'complement', 'calculator', 1280);
    await p.fill('#calc-a', '127');
    await p.fill('#calc-b', '1');
    assert.equal(await p.locator('#sum-guess').count(), 1);
    await p.fill('#sum-guess', '00000000');
    await p.press('#sum-guess', 'Enter');
    assert.match(await p.innerText('#sum-feedback'), /右から8桁目.*繰り上がり/);
    assert.ok(await p.isHidden('#calc-complement-result'));
    await p.fill('#sum-guess', '10000000');
    await p.selectOption('#overflow-guess', 'no');
    await p.selectOption('#carry-guess', '1');
    await p.click('#calc-complement-btn');
    assert.match(await p.innerText('#sum-feedback'), /範囲/);
    await p.selectOption('#overflow-guess', 'yes');
    await p.click('#calc-complement-btn');
    assert.match(await p.innerText('#sum-feedback'), /9桁目/);
    await p.selectOption('#carry-guess', '0');
    await p.click('#calc-complement-btn');
    assert.match(await p.innerText('#sum-feedback'), /一致.*繰り上がり.*説明/);
    assert.equal(await p.innerText('#signed-result'), '-128');
    assert.equal(await p.innerText('.carry-in code'), '11111110');
    await p.getByRole('button', { name: 'この計算を残して比べる' }).click();
    await p.fill('#calc-a', '-1');
    for (const field of ['sum', 'overflow', 'carry']) assert.equal(await p.inputValue('#' + field + '-guess'), '');
    await p.selectOption('#overflow-guess', 'yes');
    await p.click('#calc-complement-btn');
    await p.getByRole('button', { name: '解答と途中式を見る' }).click();
    assert.equal(await p.innerText('#signed-result'), '0');
    assert.equal(await p.locator('#signed-result').count(), 1);
    assert.match(await p.innerText('#calc-complement-result'), /9桁目への繰り上がりは 1/);
    assert.match(await p.innerText('details[open]'), /127 \+ 1 = 128/);
});

test('ビット列が16桁を超えると途中で切らず、修正を促す', async t => {
    const p = await open(t, 'complement', 'converter');
    await p.fill('#binary-input', '10000000000000001');
    await p.press('#binary-input', 'Enter');
    assert.equal(await p.inputValue('#binary-input'), '10000000000000001');
    assert.ok(await p.isHidden('#decimal-result'));
    assert.match(await p.innerText('[role=alert]'), /16桁/);
    for (const [bits, value] of [['1','-1'],['1111','-1'],['01111','15'],['1000000000000000','-32768']]) {
        await p.fill('#binary-input', bits);
        await p.press('#binary-input', 'Enter');
        assert.ok((await p.innerText('#decimal-result')).includes(value + '₁₀'));
    }
});

test('半精度で整数部を省略せず、中間の値の丸めを保存して比べる', async t => {
    const p = await open(t, 'floating-point', 'converter');
    await p.selectOption('#bit-format', '16');
    const convert = async input => {
        await p.fill('#fp-input', input);
        await p.press('#fp-input', 'Enter');
    };
    await convert('65501');
    assert.ok((await p.innerText('#conversion-steps')).includes('1111111111011101'));
    for (const [input, bit, value] of [['1.00048828125',0,'1'], ['1.00146484375',1,'1.001953125']]) {
        await convert(input);
        assert.ok((await p.innerText('#conversion-steps')).includes('ちょうど中間'));
        assert.ok((await p.innerText('#conversion-steps')).includes('末尾が ' + bit));
        assert.ok((await p.innerText('#verification')).includes('変換後の値（10進数） ' + value + '\n'));
        if (!bit) await p.getByRole('button', { name: 'この計算を残して比べる' }).click();
    }
    assert.match(await p.innerText('details[open]'), /1\.00048828125/);
    await convert('65520');
    assert.ok(await p.isHidden('#conversion-results'));
    assert.ok(await p.isVisible('[role=alert]'));
    await convert('0.0000610053539276123046875');
    assert.match(await p.innerText('#final-result'), /0 00001 0000000000/);
    assert.match(await p.innerText('#conversion-steps'), /最小の正規化数/);
});

test('練習問題は誤った桁を手掛かりにやり直し、解説は自分で開ける', async t => {
    for (const [lesson, n, wrong, right, digit] of [
        ['base-conversion', 2, '1110', '1111', 1],
        ['complement', 3, '00001001', '00000001', 4],
    ]) {
        const p = await open(t, lesson, 'quiz');
        const answer = p.locator('#answer-q' + n);
        const result = p.locator('#result-q' + n);
        assert.ok(!(await answer.getAttribute('placeholder')).includes(right));
        await answer.fill(wrong);
        await answer.press('Enter');
        assert.ok((await result.innerText()).includes('右から' + digit + '桁目'));
        assert.ok(!(await result.innerText()).includes(right));
        await result.locator('summary').click();
        assert.ok((await result.innerText()).includes(right));
        await answer.fill(right);
        assert.equal(await result.innerText(), '');
        await answer.press('Enter');
        assert.ok(await result.locator('.alert-success').isVisible());
    }
});

test('別の基数への切り替え、保存の入れ替え、最大値と範囲外からの復帰', async t => {
    const p = await open(t, 'base-conversion', 'converter', 320);
    const input = p.locator('#input-value');
    const run = async value => {
        await input.fill(value);
        await input.press('Enter');
    };
    await p.selectOption('#to-base', '16');
    await run('175');
    assert.deepEqual(await p.locator('#step2-base .division-digit').allTextContents(), ['F','A']);
    await p.getByRole('button', { name: 'この計算を残して比べる' }).click();
    await run('176');
    assert.match(await p.innerText('#step2-base'), /16の位に 1 が繰り上が/);
    await p.getByRole('button', { name: '今回の計算に入れ替える' }).click();
    const saved = p.locator('details[open]');
    assert.match(await saved.innerText(), /B0/);
    assert.doesNotMatch(await saved.innerText(), /今回|175/);
    await p.selectOption('#to-base', '8');
    await run('176');
    assert.equal(await p.locator('#step2-base [data-comparison]').count(), 0);
    assert.deepEqual(await p.locator('#step2-base .division-digit').allTextContents(), ['0','6','2']);
    await p.selectOption('#from-base', '16');
    await p.selectOption('#to-base', '2');
    await run('20000000000000');
    assert.ok(await p.isVisible('[role=alert]'));
    assert.ok(await saved.isVisible());
    await run('1fffffffffffff');
    assert.ok((await p.innerText('#final-base-result')).includes('1'.repeat(53)));
    await run('0'.repeat(64));
    assert.ok(await p.isVisible('#conversion-result'));
    await run('0'.repeat(65));
    assert.ok(await p.isHidden('#conversion-result'));
    assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('[id]')].filter(el =>
        el !== document.getElementById(el.id)).map(el => el.id)), []);
});
