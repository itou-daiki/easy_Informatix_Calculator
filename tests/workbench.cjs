const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const playwright = require('playwright');
const root = process.env.BASE_URL || 'http://127.0.0.1:19021/';
let browser;
before(async () => { browser = await playwright[process.env.ENGINE || 'chromium'].launch(); });
after(async () => { await browser.close(); });

async function page(t, width = 390) {
    const p = await browser.newPage({viewport: {width, height: 844}, hasTouch: true});
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    t.after(async () => {
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
        await p.close();
        assert.deepEqual(errors, []);
    });
    return p;
}

test('分野一覧の図から1操作で対応する入力へ進み、説明を挟んで戻れる', async t => {
    const p = await page(t, 320);
    for (const [i, id] of ['input-value','audio-duration','value-a','shift-number','calc-a','fp-input'].entries()) {
        await p.goto(root);
        const link = p.locator('.topic').nth(i);
        await link.press('Enter');
        await p.waitForLoadState();
        assert.ok(await p.isVisible('#'+id), id);
        const active = await p.getAttribute('[data-tab][aria-pressed=true]', 'data-tab');
        await p.fill('#'+id, '1');
        await p.tap('[data-tab=explanation]');
        await p.tap('[data-tab='+active+']');
        assert.equal(await p.inputValue('#'+id), '1');
    }
});

test('長い2進数は右端の一の位まで横送りせずに読み、今の入力の予想に戻れる', async t => {
    const p = await page(t, 320);
    await p.goto(root+'base-conversion.html');
    await p.tap('[data-tab=converter]');
    for (const input of ['65535','9007199254740991']) {
        await p.fill('#input-value', input);
        await p.press('#input-value','Enter');
        const result = p.locator('#step2-base');
        const over = await result.locator('.overflow-x-auto').evaluateAll(els=>Math.max(...els.map(el=>el.scrollWidth-el.clientWidth)));
        assert.equal(over, 0);
        assert.doesNotMatch(await p.innerText('.trial-guide'), /15 を/);
        assert.equal((await result.locator('.place-table tr:last-child td').allTextContents()).join(''),BigInt(input).toString(2));
        assert.ok(await result.locator('.place-table td').evaluateAll(cells=>cells.every(c=>c.clientHeight<65)));
    }
});

test('移動した桁の始点と終点を確認し、空欄から復帰しても対応が更新される', async t => {
    const p = await page(t);
    await p.goto(root+'shift-operation.html');
    await p.tap('[data-tab=experience]');
    await p.fill('#shift-number','173');
    await p.fill('#shift-amount','2');
    const table = p.locator('#shift-results .shift-bits');
    const { y, height } = await table.boundingBox();
    assert.ok(y+height < 844, '初期画面に移動先まで表示');
    assert.equal(await table.locator('path[data-from]').count(), 6);
    await table.locator('button').last().press('Enter');
    assert.match(await p.innerText('#shift-results .trace'),/1の位.*4の位/);
    await p.fill('#shift-amount','');
    assert.ok(await p.isHidden('#shift-results'));
    await p.selectOption('#shift-type','right');
    await p.fill('#shift-amount','3');
    assert.equal(await table.locator('path[data-from]').count(),5);
    await table.locator('button').last().tap();
    assert.match(await p.innerText('#shift-results .trace'),/外れ/);
    assert.match(await p.innerText('#step2-content'),/21 余り 5/);
});

test('丸める桁を見分け、中間の下と上、ゼロで表示が残らない', async t => {
    const p = await page(t,320);
    await p.goto(root+'floating-point.html');
    await p.tap('[data-tab=converter]');
    await p.selectOption('#bit-format','16');
    for (const [input,before,after] of [['1.00048828125','0','0'],['1.00146484375','1','0'],['1.9999','1','0']]) {
        await p.fill('#fp-input',input);
        await p.press('#fp-input','Enter');
        const row = p.locator('.round-track');
        assert.equal(await row.count(),1);
        assert.deepEqual(await row.locator('b').allTextContents(),[before,'1',after]);
    }
    await p.fill('#fp-input','0');
    await p.press('#fp-input','Enter');
    assert.ok(await p.isHidden('.round-track'));
});

test('音声の保存と入替のたびに共通目盛りで比較し、無効な値では比較しない', async t => {
    const p=await page(t);
    await p.goto(root+'data-size.html');
    await p.tap('[data-tab=audio]');
    const calc=async x=>{await p.fill('#audio-duration',x);await p.press('#audio-duration','Enter');};
    await calc('2');
    await p.getByRole('button',{name:'この計算を残して比べる'}).tap();
    await calc('6');
    const chart=p.locator('.size-compare:visible');
    assert.equal(await chart.count(),1);
    const bars=()=>chart.locator('meter').evaluateAll(ns=>ns.map(n=>n.value/n.max));
    assert.deepEqual(await bars(),[1,1/3]);
    await p.getByRole('button',{name:'今回の計算に入れ替える'}).tap();
    await calc('0.5');
    assert.deepEqual(await bars(),[1/12,1]);
    await calc('0.001');
    assert.equal(await chart.count(),0);
    assert.match(await p.innerText('.saved-work:visible'), /6秒分/);
});
