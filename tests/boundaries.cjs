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

test('符号なし6桁の63 + 1を7桁と比較し、予想と保存した筆算を分離する', async t => {
    const p = await open(t, 'complement', 'calculator', 390);
    assert.equal(await p.locator('#calc-width').count(), 1);
    await p.selectOption('#calc-mode', 'unsigned');
    await p.selectOption('#calc-width', '6');
    await p.fill('#calc-a', '63');
    await p.fill('#calc-b', '1');
    await p.fill('#sum-guess', '1000000');
    await p.press('#sum-guess', 'Enter');
    assert.match(await p.innerText('#sum-feedback'), /7桁.*和.*合っています.*下位6ビット/);
    assert.ok(await p.isHidden('#calc-complement-result'));
    await p.fill('#sum-guess', '000000');
    await p.selectOption('#overflow-guess', 'yes');
    await p.selectOption('#carry-guess', '1');
    await p.press('#sum-guess', 'Enter');
    const out = p.locator('#calc-complement-result');
    assert.match(await p.innerText('#sum-feedback'), /一致/);
    assert.match(await out.innerText(), /63 \+ 1 = 64/);
    assert.match(await out.innerText(), /7桁.*必要/);
    assert.equal(await out.locator('.exact-bits').innerText(), '1000000');
    assert.equal(await out.locator('.signed-sum tr:last-child code').innerText(), '000000');
    assert.match(await out.innerText(), /7桁目への繰り上がりは 1/);
    assert.match(await out.innerText(), /符号付き.*-1 \+ 1 = 0/);
    await p.getByRole('button', {name:'この計算を残して比べる'}).click();
    await p.selectOption('#calc-width', '7');
    assert.ok(await out.isHidden());
    for (const id of ['sum','carry','overflow']) assert.equal(await p.inputValue('#' + id + '-guess'), '');
    assert.equal(await p.inputValue('#calc-a'), '63');
    assert.equal(await p.getAttribute('#calc-a','max'), '127');
    await p.press('#calc-b','Enter');
    assert.match(await out.innerText(), /オーバーフローなし/);
    assert.match(await out.innerText(), /8桁目への繰り上がりは 0/);
    assert.equal(await out.locator('.signed-sum tr:last-child code').innerText(), '1000000');
    assert.match(await out.innerText(), /符号付き.*63 \+ 1 = 64.*-64/);
    assert.match(await p.innerText('details[open]'), /下位6ビット/);
    assert.doesNotMatch(await p.innerText('details[open]'), /下位7ビット/);
});

test('入力が入らない場合は、両方の値を保てる設定でやり直せる', async t => {
    const p = await open(t, 'complement', 'calculator', 390);
    await p.selectOption('#calc-width', '5');
    await p.fill('#calc-a', '31');
    await p.press('#calc-b', 'Enter');
    const error = p.locator('[role=alert]');
    assert.match(await error.innerText(), /値A.*符号付き5ビット.*符号なし5ビット/);
    await p.selectOption('#calc-mode', 'unsigned');
    assert.equal(await p.inputValue('#calc-a'), '31');
    await p.press('#calc-b', 'Enter');
    assert.equal(await p.innerText('#unsigned-result'), '0');
    await p.fill('#calc-b', '-1');
    await p.press('#calc-b', 'Enter');
    assert.match(await error.innerText(), /値B.*符号なし5ビット.*符号付き6ビット/);
    await p.selectOption('#calc-mode', 'signed');
    await p.selectOption('#calc-width', '6');
    await p.press('#calc-b', 'Enter');
    assert.equal(await p.innerText('#signed-result'), '30');
});

test('同じビット列の左端を符号付き・符号なしの両方の重みで読む', async t => {
    const p = await open(t, 'complement', 'converter', 320);
    for (const [word, signed, unsigned] of [
        ['1', -1, 1], ['10000', -16, 16], ['11111', -1, 31], ['011111', 31, 31],
        ['1010011', -45, 83], ['1000000000000000', -32768, 32768]
    ]) {
        await p.fill('#binary-input', word);
        await p.press('#binary-input','Enter');
        const rows = p.locator('#decimal-result .bit-readings tr');
        assert.equal(await rows.count(), 2);
        assert.ok((await rows.nth(0).innerText()).includes('符号付き'));
        assert.ok((await rows.nth(0).innerText()).includes(signed + '₁₀'));
        assert.ok((await rows.nth(1).innerText()).includes('符号なし'));
        assert.ok((await rows.nth(1).innerText()).includes(unsigned + '₁₀'));
        if (signed < 0) {
            assert.match(await p.innerText('#decimal-result .step-card:first-child'), /符号付き.*負の数/);
            assert.match(await p.innerText('#decimal-result'), /絶対値.*符号なし/);
        }
    }
    await p.selectOption('#bit-length', '7');
    await p.fill('#decimal-input', '-64');
    await p.press('#decimal-input','Enter');
    const result = p.locator('#complement-result');
    assert.match(await result.innerText(), /1000000/);
    assert.match(await result.innerText(), /符号なし.*64₁₀/);
    await p.selectOption('#bit-length','6');
    assert.ok(await result.isHidden());
    await p.press('#decimal-input','Enter');
    assert.match(await p.innerText('[role=alert]'), /-32 ～ 31/);
});

test('最上位が変わる桁あふれと負になる引き算を、桁数と符号で区別する', async t => {
    const p = await open(t, 'complement', 'calculator', 320);
    const out = p.locator('#calc-complement-result');
    for (const [width, mode, a, op, b, exactBits, kept, carry, value] of [
        [5,'unsigned',31,'add',1,'100000','00000',1,0],
        [5,'signed',15,'add',1,'010000','10000',0,-16],
        [5,'signed',-16,'sub',1,'101111','01111',1,15],
        [7,'signed',0,'sub',-64,'01000000','1000000',0,-64],
        [4,'unsigned',2,'sub',5,null,'1101',0,13],
        [1,'signed',-1,'add',-1,'10','0',1,0],
        [16,'unsigned',65535,'add',1,'10000000000000000','0000000000000000',1,0],
    ]) {
        await p.selectOption('#calc-width', String(width));
        await p.selectOption('#calc-mode', mode);
        await p.fill('#calc-a', String(a));
        await p.fill('#calc-b', String(b));
        await p.selectOption('#calc-op', op);
        await p.press('#calc-b','Enter');
        const text = await out.innerText();
        assert.match(text, /オーバーフローあり/);
        assert.doesNotMatch(text, /NaN|undefined/);
        assert.ok(text.includes((width + 1) + '桁目への繰り上がりは ' + carry));
        assert.equal(await out.locator('#' + mode + '-result').innerText(), String(value));
        assert.equal(await out.locator('.signed-sum tr:last-child code').innerText(), kept);
        if (exactBits) assert.equal(await out.locator('.exact-bits').innerText(), exactBits);
        else assert.match(text, /符号なしでは.*負数/);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    }
    await p.selectOption('#calc-mode','signed');
    assert.ok(await out.isHidden());
    await p.press('#calc-b','Enter');
    assert.match(await p.innerText('[role=alert]'), /値A.*-32768 ～ 32767/);
});

test('基数変換で桁が増えたときだけ、元の幅に残る部分と和を結びつける', async t => {
    const p = await open(t, 'base-conversion', 'converter', 1280);
    const run = async value => {
        await p.fill('#input-value', String(value));
        await p.press('#input-value','Enter');
    };
    await run(511);
    await p.getByRole('button', {name:'この計算を残して比べる'}).click();
    await run(512);
    const text = await p.innerText('#step2-base');
    assert.match(text, /512の位に.*繰り上が.*10桁/);
    assert.match(text, /下位9桁.*000000000/);
    await p.setViewportSize({ width: 320, height: 640 });
    const scroll = await p.locator('#step2-base .overflow-x-auto').evaluate(el => el.scrollWidth - el.clientWidth);
    assert.equal(scroll, 0, '512の位から一の位まで一度に見える');
    await run(513);
    assert.doesNotMatch(await p.innerText('#step2-base'), /下位9桁/);
});

for (const script of ['main.js', 'complement.js']) {
    test(script + ' の読み込み中に押した最後のタブが初期化後に開く', async t => {
        const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
        const url = new URL('complement.html', process.env.BASE_URL || 'http://127.0.0.1:19021/');
        // クリックが届くまでスクリプトの応答を保留し、初期化より先にタップする。
        let resume;
        const gate = new Promise(resolve => { resume = resolve; });
        t.after(async () => { resume(); await p.close(); });
        await p.route('**/assets/js/' + script, async route => {
            await gate;
            await route.continue();
        });
        await p.addInitScript(() => {
            window.tabClicks = [];
            document.addEventListener('click', e => {
                if (e.target.dataset.tab) window.tabClicks.push([e.target.dataset.tab, e.isTrusted, !!window.tabManager]);
            }, true);
        });
        await p.goto(url.href, { waitUntil: 'commit' });
        const tabs = script === 'main.js' ? ['calculator'] : ['converter', 'calculator'];
        for (const name of tabs) await p.locator('[data-tab=' + name + ']').tap();
        await p.waitForFunction(n => window.tabClicks.length >= n, tabs.length);
        resume();
        await p.waitForLoadState('domcontentloaded');
        assert.deepEqual(await p.evaluate(() => window.tabClicks), tabs.map(name => [name, true, false]));
        assert.equal(await p.getAttribute('[data-tab=calculator]', 'aria-pressed'), 'true');
        assert.ok(await p.isVisible('#calc-mode'));
        await p.press('#calc-b', 'Enter');
        assert.equal(await p.innerText('#signed-result'), '-128');
        await p.locator('[data-tab=quiz]').tap();
        assert.ok(await p.isVisible('#answer-q1'));
        assert.ok(await p.isHidden('#calc-mode'));
    });
}

test('同じ整数の表記を変えても繰り上がりと重みを追い、負の符号まで検算できる', async t => {
    const p = await open(t, 'base-conversion', 'converter');
    const enter = async (value, id = 'input-value') => {
        await p.fill('#' + id, value);
        await p.press('#' + id, 'Enter');
    };
    await enter('+15');
    await p.getByRole('button', { name: 'この計算を残して比べる' }).click();
    await p.fill('#input-value', '16.0');
    await enter('00001', 'base-guess');
    assert.match(await p.innerText('#base-feedback'), /右から1桁目.*余り/);
    await enter('10000.0', 'base-guess');
    assert.match(await p.innerText('#step2-base'), /16の位に.*5桁.*0000/);
    assert.match(await p.innerText('#step2-base .place-check'), /1×16.*0×1 = 16/);
    await enter('-16');
    assert.equal(await p.locator('#step2-base [data-comparison]').count(), 0);
    await p.selectOption('#from-base', '2');
    await p.selectOption('#to-base', '10');
    await enter('-10000');
    assert.match(await p.innerText('#step1-base'), /1×16.*0×1.*= -16/);
    assert.doesNotMatch(await p.innerText('#conversion-result'), /小数部分/);
    await p.selectOption('#from-base', '16');
    await enter('-1F.A');
    assert.match(await p.innerText('#step1-base'), /1×16.*15×1.*10\/16.*= -31\.625/);
    await enter('1F.A');
    assert.match(await p.innerText('#step1-base'), /1×16.*15×1.*10\/16.*= 31\.625/);
    // 予想欄と違い、練習問題2は0と1だけを書く。
    await p.click('[data-tab=quiz]');
    await enter('1111.0', 'answer-q2');
    assert.match(await p.innerText('#result-q2'), /0と1/);
    await enter('1111', 'answer-q2');
    assert.ok(await p.isVisible('#result-q2 .alert-success'));
});

test('結果と重みを選択したテキストでも基数と指数を値の桁から区別できる', async t => {
    const p = await open(t, 'base-conversion', 'converter', 320);
    const selected = selector => p.locator(selector).first().evaluate(element => {
        const selection = window.getSelection();
        selection.selectAllChildren(element);
        const text = selection.toString();
        selection.removeAllRanges();
        return text;
    });
    await p.press('#input-value', 'Enter');
    await p.getByRole('button', { name: 'この計算を残して比べる' }).click();
    await p.fill('#input-value', '16');
    await p.press('#input-value', 'Enter');
    assert.equal(await selected('#final-base-result'), '16₁₀ = 10000₂');
    assert.equal(await selected('.saved-work .base-equation'), '15₁₀ = 1111₂');
    assert.equal(await selected('#step2-base .place-table td'), '2⁴');
    await p.fill('#input-value', '1024');
    await p.press('#input-value', 'Enter');
    assert.equal(await selected('#step2-base .place-table td'), '2¹⁰');
    await p.selectOption('#to-base', '16');
    await p.fill('#input-value', '0.1');
    await p.press('#input-value', 'Enter');
    assert.equal(await selected('#final-base-result'), '0.1₁₀ ≈ 0.199999999999…₁₆');
});

test('2の補数に変換できない値は必要なビット数を示し、16ビットを超えたら値の訂正を促す', async t => {
    const p = await open(t, 'complement', 'converter');
    const error = p.locator('[role=alert]');
    for (const [n, bits, needed, expected] of [
        [16, 5, 6, '010000'], [-17, 5, 6, '101111'], [128, 4, 9, '010000000'],
        [-32768, 8, 16, '1000000000000000']
    ]) {
        await p.selectOption('#bit-length', String(bits));
        await p.fill('#decimal-input', String(n));
        await p.press('#decimal-input', 'Enter');
        assert.ok(await p.isHidden('#complement-result'));
        assert.ok((await error.innerText()).includes('「ビット数」を' + needed + 'ビット'));
        await p.selectOption('#bit-length', String(needed));
        assert.ok(await error.isHidden());
        assert.equal(await p.inputValue('#decimal-input'), String(n));
        await p.press('#decimal-input', 'Enter');
        assert.equal(await p.innerText('#complement-result caption code'), expected);
    }
    for (const value of ['-32769', '32768']) {
        await p.fill('#decimal-input', value);
        await p.press('#decimal-input', 'Enter');
        assert.match(await error.innerText(), /16ビット.*入力値/);
        assert.doesNotMatch(await error.innerText(), /17ビット/);
    }
});

test('他分野から戻るとブラウザが復元した値、変換先と予想の案内が一致する', async t => {
    const p = await open(t, 'base-conversion', 'converter');
    await p.goto(new URL('base-conversion.html#converter', p.url()).href);
    await p.fill('#input-value', '0.1');
    await p.selectOption('#to-base', '16');
    await p.press('#input-value', 'Enter');
    await p.getByRole('link', { name: '2の補数', exact: true }).click();
    await p.goBack();
    await p.waitForSelector('#input-value');
    await p.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
    // フォームを復元するかはブラウザに任せ、表示中の条件を基準にする。
    const guide = await p.innerText('.trial-guide');
    if (await p.inputValue('#input-value') === '0.1') {
        assert.match(guide, /小数第12位/);
        assert.doesNotMatch(guide, /15 を/);
    } else {
        assert.equal(await p.inputValue('#input-value'), '15');
    }
    assert.equal(await p.getAttribute('#base-guess', 'placeholder'), await p.inputValue('#to-base') + '進数で入力');
});

test('循環の2周目以降の予想も間違えた桁の掛け算に戻れる', async t => {
    const p = await open(t, 'base-conversion', 'converter');
    await p.fill('#input-value', '0.1');
    for (const [digits, pattern] of [
        ['0.000110001001', /小数第8位.*0\.8 × 2/],
        ['0.000110011000', /小数第12位.*0\.8 × 2/],
        ['0.0001100110011', /第12位まで/]
    ]) {
        await p.fill('#base-guess', digits);
        await p.press('#base-guess', 'Enter');
        assert.match(await p.innerText('#base-feedback'), pattern);
        assert.ok(await p.isHidden('#conversion-result'));
    }
    await p.fill('#base-guess', '0.000110011001');
    await p.press('#base-guess', 'Enter');
    assert.match(await p.innerText('#base-feedback'), /一致/);
    assert.match(await p.innerText('#step2-base'), /第2位から「0011」が循環/);
});
