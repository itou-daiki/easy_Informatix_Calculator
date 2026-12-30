const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const playwright = require('playwright');
const root = process.env.BASE_URL || 'http://127.0.0.1:19021/';
const toggle = '[data-dit-theme-toggle]';
const theme = 'dit-lab-theme';
let browser;
before(async () => { browser = await playwright[process.env.ENGINE || 'chromium'].launch(); });
after(async () => { await browser?.close(); });

async function page(t, width = 390) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, colorScheme: 'light' });
    const p = await context.newPage();
    const errors = [];
    context.on('weberror', event => errors.push(event.error().message));
    t.after(async () => { await context.close(); assert.deepEqual(errors, []); });
    return p;
}

async function expectTheme(p, expected) {
    assert.equal(await p.getAttribute('html', 'data-theme'), expected);
    assert.equal(await p.getAttribute(toggle, 'aria-pressed'), String(expected === 'dark'));
    assert.equal(await p.getAttribute(toggle, 'aria-label'), 'ダークモード');
    assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme), expected);
}

test('一覧と6分野でロゴ・制作リンク・明暗ボタンが重ならず、別の分野へ同じ入口から移れる', async t => {
    const p = await page(t, 320);
    await p.goto(root);
    const links = await p.locator('.topic').evaluateAll(nodes => nodes.map(n => n.href));
    assert.equal(links.length, 6);
    for (const url of [root, ...links]) {
        if (url !== root) await p.goto(url);
        assert.equal(await p.locator('[data-dit-logo]').count(), 1);
        assert.equal(await p.locator('header a[data-dit-logo][href="https://dit-lab.jp/"] img[alt="Dit-Lab."]')
            .evaluate(img => img.complete && img.naturalWidth > 0), true);
        assert.equal(await p.locator('[data-dit-credit]').count(), 2);
        for (const area of ['header', 'footer']) {
            const link = p.locator(area + ' a[data-dit-credit="' + area + '"]');
            assert.equal(await link.getAttribute('href'), 'https://dit-lab.jp/profile/');
            assert.equal(await link.innerText(), 'Created by Dit-Lab,(Daiki ITO)');
            assert.ok(await link.isVisible());
        }
        const title = p.locator('header .app-title');
        assert.equal(await title.innerText(), 'easy Informatix Calculator');
        assert.equal(await p.locator(toggle).count(), 1);
        const [logo, name, by, btn, main] = await Promise.all(
            ['[data-dit-logo]', 'header .app-title', 'header [data-dit-credit]', 'header ' + toggle, 'main']
                .map(s => p.locator(s).boundingBox()));
        assert.ok(logo.x + logo.width <= name.x && name.x + name.width <= btn.x + 1);
        assert.ok(name.y + name.height <= by.y + 1 && by.x + by.width <= btn.x + 1);
        assert.ok(btn.y < name.y + name.height && by.y + by.height <= main.y);
        assert.deepEqual([btn.width, btn.height], [44, 44]);
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320);
        if (url !== root) {
            const footer = await p.locator('footer nav a').evaluateAll(nodes => nodes.map(n => n.href));
            const home = new URL('index.html', root).href;
            assert.deepEqual(footer, [home, ...links.filter(link => link !== url)]);
        }
    }
    await p.emulateMedia({ media: 'print' });
    for (const selector of ['[data-dit-logo]', '[data-dit-credit]', toggle]) {
        assert.equal(await p.locator(selector + ':visible').count(), 0);
    }
    assert.ok(await p.isVisible('main'));
});

test('未選択ならOSの明暗に従い、キーボードで選んだ色は再読込・別ページ・履歴復帰で維持する', async t => {
    const p = await page(t, 1280);
    await p.goto(root);
    await expectTheme(p, 'light');
    await p.emulateMedia({ colorScheme: 'dark' });
    await p.waitForSelector('html[data-theme=dark]');
    await expectTheme(p, 'dark');
    assert.equal(await p.evaluate(key => localStorage.getItem(key), theme), null);
    await p.focus(toggle);
    await p.keyboard.press('Space');
    await expectTheme(p, 'light');
    assert.equal(await p.evaluate(key => localStorage.getItem(key), theme), 'light');
    await p.reload();
    await expectTheme(p, 'light');
    await p.locator('.topic').first().press('Enter');
    await p.waitForSelector('#input-value');
    await p.press(toggle, 'Enter');
    await expectTheme(p, 'dark');
    await p.goBack();
    await expectTheme(p, 'dark');
});

test('旧設定を引き継ぎ、設定済みの共通テーマと別タブの変更を優先する', async t => {
    const p = await page(t);
    await p.goto(root);
    await p.evaluate(() => localStorage.setItem('theme', 'dark'));
    await p.reload();
    await expectTheme(p, 'dark');
    assert.equal(await p.evaluate(key => localStorage.getItem(key), theme), 'dark');
    const other = await p.context().newPage();
    await other.goto(root + 'base-conversion.html#converter');
    await other.tap(toggle);
    await p.waitForSelector('html[data-theme=light]');
    await expectTheme(p, 'light');
    await other.close();
    await p.reload();
    await expectTheme(p, 'light');
});

test('保存を拒否されても、初期化前の最初のタップで配色と選んだタブが変わる', async t => {
    const p = await page(t);
    await p.addInitScript(() => {
        Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } });
    });
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await p.route('**/assets/js/main.js', async route => { await gate; await route.continue(); }, { times: 1 });
    try {
        await p.goto(root + 'data-size.html#audio', { waitUntil: 'commit' });
        await p.tap('header button');
        await expectTheme(p, 'dark');
        await p.tap('[data-tab=video]');
    } finally { release(); }
    await p.waitForLoadState();
    await expectTheme(p, 'dark');
    assert.equal(await p.getAttribute('[data-tab=video]', 'aria-pressed'), 'true');
    await p.tap(toggle);
    await expectTheme(p, 'light');
    assert.ok(await p.isVisible('#video-duration'));
});

test('タブを変えても履歴を増やさず、再読み込みと別分野からの「戻る」で選択が一致する', async t => {
    const p = await page(t);
    await p.goto(root + 'data-size.html#audio');
    const length = await p.evaluate(() => history.length);
    await p.tap('[data-tab=image]');
    await p.press('[data-tab=video]', 'Enter');
    assert.equal(new URL(p.url()).hash, '#video');
    assert.equal(await p.evaluate(() => history.length), length);
    await p.reload();
    assert.ok(await p.isVisible('#video-duration'));
    await p.getByRole('link', {name: '2の補数', exact: true}).click();
    await p.waitForSelector('#calc-a');
    await p.goBack();
    assert.ok(await p.isVisible('#video-duration'));
    assert.deepEqual(await p.locator('[data-tab][aria-pressed=true]').allTextContents(), ['動画']);
    await p.goto(root + 'data-size.html#image');
    await p.waitForSelector('[data-tab=image][aria-pressed=true]');
    await p.goBack();
    await p.waitForSelector('[data-tab=video][aria-pressed=true]');
    assert.ok(await p.isVisible('#video-duration'));
});
