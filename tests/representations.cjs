const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const playwright = require('playwright');

let browser;
before(async () => { browser = await playwright[process.env.ENGINE || 'chromium'].launch(); });
after(async () => { await browser?.close(); });

async function open(t, lesson, tab, width = 390) {
    const p = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 720 }, hasTouch: true });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    t.after(async () => {
        const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        await p.close();
        assert.equal(overflow, 0);
        assert.deepEqual(errors, []);
    });
    await p.goto(new URL(lesson + '.html', process.env.BASE_URL || 'http://127.0.0.1:19021/').href);
    await p.tap('[data-tab=' + tab + ']');
    return p;
}
async function enter(p, id, value) {
    await p.fill('#' + id, value);
    await p.press('#' + id, 'Enter');
}
const keep = p => p.getByRole('button', { name: 'この計算を残して比べる' }).tap();

test('小数部は掛けた順で予想を直し、有限・循環・桁数による省略を区別する', async t => {
    const p = await open(t, 'base-conversion', 'converter', 320);
    await p.fill('#input-value', '0.625');
    await enter(p, 'base-guess', '0.110');
    assert.match(await p.innerText('#base-feedback'), /小数第2位.*× 2/);
    assert.ok(await p.isHidden('#conversion-result'));
    await enter(p, 'base-guess', '0.101');
    assert.match(await p.innerText('#final-base-result'), /= 0.101/);
    assert.deepEqual(await p.locator('.fraction-digit').allTextContents(), ['1','0','1']);
    await keep(p);
    await enter(p, 'input-value', '0.1');
    assert.match(await p.innerText('#final-base-result'), /≈ 0.000110011001…/);
    assert.match(await p.innerText('#step2-base'), /循環/);
    assert.match(await p.innerText('details[open]'), /0.625/);
    await enter(p, 'input-value', '0.0001220703125');
    assert.match(await p.innerText('#final-base-result'), /= 0.0000000000001/);
    await p.selectOption('#from-base', '2');
    await p.selectOption('#to-base', '10');
    await enter(p, 'input-value', '10.011');
    assert.match(await p.innerText('#final-base-result'), /= 2.375/);
    await enter(p, 'input-value', '10..011');
    assert.ok(await p.isHidden('#conversion-result'));
    await p.getByRole('button', { name: '残した計算を消す' }).tap();
    await enter(p, 'input-value', '11');
    assert.doesNotMatch(await p.innerText('#conversion-result'), /循環|0.625/);
});

test('同じ値を2進・10進で比べても入力形式と下書きが失われない', async t => {
    const p = await open(t, 'floating-point', 'converter');
    await enter(p, 'fp-input', '0.625');
    await keep(p);
    await p.check('input[value=binary]');
    assert.ok(await p.isHidden('#conversion-results'));
    assert.equal(await p.inputValue('#fp-input'), '0.101');
    await p.press('#fp-input', 'Enter');
    assert.match(await p.innerText('#conversion-results'), /0.101.*2進数/);
    assert.match(await p.innerText('.saved-work'), /0.625.*10進数/);
    assert.equal(await p.innerText('#final-result .float-bits'), await p.innerText('.saved-work .float-bits'));
    await p.fill('#fp-input', '-1.');
    assert.ok(await p.isHidden('#conversion-results'));
    await p.check('input[value=decimal]');
    assert.equal(await p.inputValue('#fp-input'), '0.625');
    await p.check('input[value=binary]');
    assert.equal(await p.inputValue('#fp-input'), '-1.');
});

test('負の丸め方向を予想し直し、精度切替・負のゼロ・桁上がりを検証する', async t => {
    const p = await open(t, 'floating-point', 'converter', 1280);
    assert.equal(await p.locator('#round-guess').count(), 1);
    await p.selectOption('#bit-format', '16');
    await p.fill('#fp-input', '-0.1');
    await p.selectOption('#round-guess', 'less');
    await p.press('#fp-input', 'Enter');
    assert.ok(await p.isHidden('#conversion-results'));
    assert.match(await p.innerText('#round-feedback'), /負/);
    await p.selectOption('#round-guess', 'greater');
    await p.press('#fp-input', 'Enter');
    assert.match(await p.innerText('#verification'), /-0.0999755859375/);
    await keep(p);
    await p.selectOption('#bit-format', '32');
    assert.equal(await p.inputValue('#round-guess'), '');
    assert.ok(await p.isHidden('#conversion-results'));
    await p.press('#fp-input', 'Enter');
    assert.match(await p.innerText('#verification'), /-0.100000001490116119384765625/);
    await p.selectOption('#bit-format', '16');
    await enter(p, 'fp-input', '-1e-8');
    assert.match(await p.innerText('#verification'), /-0\n.*0.00000001/);
    await enter(p, 'fp-input', '1.9999');
    assert.match(await p.innerText('#conversion-steps'), /桁上がり/);
    await enter(p, 'fp-input', '1e');
    assert.ok(await p.isHidden('#conversion-results'));
    assert.match(await p.innerText('.saved-work'), /-0.0999755859375/);
});

test('単位換算で小さい値と整数の全桁、1000倍と1024倍を保つ', async t => {
    const p = await open(t, 'data-size', 'converter', 320);
    await p.selectOption('#from-unit', 'bit');
    await p.selectOption('#to-unit', 'tb');
    await enter(p,'unit-value','1');
    assert.match(await p.innerText('#unit-result'), /0.0000000000001136868377216160297393798828125 TiB/);
    await p.selectOption('#to-unit', 'byte');
    await enter(p,'unit-value','9007199254740993');
    assert.match(await p.innerText('#unit-result'), /1,125,899,906,842,624.125 Byte/);
    await p.selectOption('#from-unit','mb');
    await enter(p,'unit-value','0.625');
    assert.match(await p.innerText('#unit-result'), /655,360 Byte/);
    await keep(p);
    await p.selectOption('#from-unit','si-mb');
    assert.ok(await p.isHidden('#unit-result'));
    await p.press('#unit-value','Enter');
    assert.match(await p.innerText('#unit-result'), /625,000 Byte/);
    assert.match(await p.innerText('.saved-work'), /655,360 Byte/);
});

test('音声と動画で秒数を変え、標本やフレームの端数、音声の有無を確認する', async t => {
    const p = await open(t,'data-size','audio');
    await p.selectOption('#audio-rate','22050');
    await enter(p,'audio-duration','3');
    assert.match(await p.innerText('#audio-result'), /22\.05 kHz/);
    await keep(p);
    await enter(p,'audio-duration','0.5');
    assert.match(await p.innerText('#audio-result'), /44,100 Byte/);
    await enter(p,'audio-duration','0.001');
    assert.ok(await p.isHidden('#audio-result'));
    assert.match(await p.innerText('[role=alert]'), /標本/);
    await p.tap('[data-tab=video]');
    await enter(p,'video-duration','0.5');
    assert.match(await p.innerText('#video-result'), /747,201,600 bit/);
    await p.uncheck('#video-audio');
    assert.ok(await p.isHidden('#video-result'));
    await p.press('#video-duration','Enter');
    assert.match(await p.innerText('#video-result'), /746,496,000 bit/);
    await enter(p,'video-duration','0.25');
    assert.ok(await p.isHidden('#video-result'));
    assert.match(await p.innerText('[role=alert]:visible'), /フレーム/);
    await p.tap('[data-tab=audio]');
    assert.match(await p.innerText('.saved-work:visible'), /264,600 Byte/);
});

test('論理演算で9桁を一括入力しても無断で切り詰めず、8桁に直せる', async t => {
    const p = await open(t, 'logical-operations','calculator',320);
    for (const [id, output] of [['value-a','calc-result'],['value-b','calc-result'],['not-value','not-result']]) {
        await p.fill('#'+id, '');
        await p.keyboard.insertText('100000001');
        await p.press('#'+id,'Enter');
        assert.equal(await p.inputValue('#'+id),'100000001');
        assert.ok(await p.isHidden('#'+output));
        assert.match(await p.innerText('[role=alert]'),/8/);
        await enter(p,id,'10000001');
        assert.ok(await p.isVisible('#'+output));
        const table = p.locator('#'+output+' .overflow-x-auto');
        assert.equal(await table.evaluate(e=>e.scrollWidth-e.clientWidth),0);
    }
});

test('狭幅のシフトで全8桁と外れたビットを左右とも読める', async t => {
    const p = await open(t,'shift-operation','experience',320);
    await p.fill('#shift-number','131');
    await p.fill('#shift-amount','2');
    assert.match(await p.innerText('#step3-content'), /左端.*10/);
    await keep(p);
    await p.selectOption('#shift-type','right');
    assert.match(await p.innerText('#step3-content'), /右端.*11/);
    assert.match(await p.innerText('#step2-content'), /余り 3/);
    assert.match(await p.innerText('.saved-work'), /左端.*10/);
    assert.equal(await p.locator('#shift-results table').evaluateAll(tables=>tables.filter(t=>t.scrollWidth>t.parentElement.clientWidth+1).length),0);
});

test('どの教材も共通スクリプトの読み込み前に押したタブを初期化後に開く', async t => {
    const p = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    t.after(() => p.close());
    const failures = [];
    for (const [page, tab] of [['base-conversion','converter'], ['data-size','audio'],
        ['floating-point','converter'], ['logical-operations','calculator'], ['shift-operation','experience'],
        ['complement','calculator']]) {
        let resume;
        const waiting = new Promise(resolve => { resume = resolve; });
        await p.route('**/assets/js/main.js', async route => {
            await waiting;
            await route.continue();
        }, { times: 1 });
        try {
            const url = new URL(page + '.html', process.env.BASE_URL || 'http://127.0.0.1:19021/');
            await p.goto(url.href, { waitUntil: 'commit' });
            await p.tap('[data-tab=' + tab + ']');
        } finally {
            resume();
        }
        await p.waitForLoadState('domcontentloaded');
        const linked = await p.locator('[data-tab][aria-pressed="true"]').evaluate(button =>
            document.getElementById(button.getAttribute('aria-controls'))?.dataset.tabContent);
        if (linked !== tab || new URL(p.url()).hash !== '#' + tab ||
            !await p.isVisible('[data-tab-content=' + tab + ']')) {
            failures.push(page);
        }
    }
    assert.deepEqual(failures, []);
});
