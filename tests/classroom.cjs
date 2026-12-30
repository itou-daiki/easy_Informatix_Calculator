// 静的サーバーを起動し、Playwright が使える環境で node --test tests/classroom.cjs
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

async function open(t, path = '', width = 1280) {
  const page = await browser.newPage({ viewport: { width, height: 840 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  await page.goto(new URL(path, process.env.BASE_URL || 'http://127.0.0.1:19021/').href);
  return page;
}

async function lesson(t, name, tab) {
  const page = await open(t, name + '.html');
  await page.click('[data-tab="' + tab + '"]');
  return page;
}

test('10→2と2→10は位の重みも一致し、不正な桁で前の結果を消す', async t => {
  const p = await lesson(t, 'base-conversion', 'converter');
  await p.fill('#input-value', '10');
  await p.click('#convert-base-btn');
  assert.match(await p.innerText('#final-base-result'), /1010/);
  await p.fill('#input-value', '0');
  await p.click('#convert-base-btn');
  assert.match(await p.innerText('#step2-base'), /0 ÷ 2 = 0/);
  await p.selectOption('#from-base', '2');
  await p.selectOption('#to-base', '10');
  await p.fill('#input-value', '1010');
  await p.click('#convert-base-btn');
  assert.match(await p.innerText('#step1-base'), /1×8 \+ 0×4 \+ 1×2 \+ 0×1/);
  for (const value of ['', '2', '１１', '1?', '1'.repeat(1024)]) {
    await p.fill('#input-value', value);
    await p.click('#convert-base-btn');
    assert.ok(await p.isVisible('[role=alert]'));
    assert.ok(await p.isHidden('#conversion-result'));
  }
});

test('データ量の微小値、画像の整数、音声、動画の音声有無を確認する', async t => {
  const p = await lesson(t, 'data-size', 'converter');
  await p.click('#convert-unit-btn');
  assert.doesNotMatch(await p.innerText('#unit-result-display'), /= 0 MB/);
  await p.click('[data-tab=image]');
  await p.fill('#image-width', '1');
  await p.fill('#image-height', '1');
  await p.click('#calc-image-btn');
  assert.match(await p.innerText('#image-result-display'), /24 bit/);
  await p.fill('#image-width', '1.5');
  await p.click('#calc-image-btn');
  assert.ok(await p.isVisible('[role=alert]'));
  await p.click('[data-tab=audio]');
  await p.fill('#audio-duration', '1');
  await p.click('#calc-audio-btn');
  assert.match(await p.innerText('#audio-result-display'), /1,411,200 bit/);
  await p.click('[data-tab=video]');
  await p.fill('#video-duration', '1');
  for (const [audio, expected] of [[true, '1,494,403,200'], [false, '1,492,992,000']]) {
    await p.setChecked('#video-audio', audio);
    await p.click('#calc-video-btn');
    assert.ok((await p.innerText('#video-result-display')).includes(expected));
  }
});

test('論理演算は桁を合わせて計算し、不正な値を拒否する', async t => {
  const p = await lesson(t, 'logical-operations', 'calculator');
  await p.fill('#value-a', '1101');
  await p.fill('#value-b', '11');
  for (const [op, answer] of Object.entries({and:'0001', or:'1111', xor:'1110', nand:'1110', nor:'0000'})) {
    await p.selectOption('#operation', op);
    await p.click('#calc-btn');
    assert.ok((await p.innerText('#calc-result')).includes('= ' + answer));
  }
  await p.fill('#not-value', '1010');
  await p.click('#not-btn');
  assert.match(await p.innerText('#not-result'), /0101/);
  await p.fill('#not-value', '102');
  await p.click('#not-btn');
  assert.ok(await p.isVisible('[role=alert]'));
  assert.ok(await p.isHidden('#not-result'));
});

test('シフトは数学上の積と下位8ビットを分け、整数以外や範囲外を拒否する', async t => {
  const p = await lesson(t, 'shift-operation', 'experience');
  await p.fill('#shift-number', '255');
  const text = await p.innerText('#step2-content');
  assert.match(text, /255 × 2 = 510/);
  assert.match(text, /254/);
  await p.selectOption('#shift-type', 'right');
  assert.match(await p.innerText('#step2-content'), /余り.*1/);
  for (const invalid of ['', '256', '-1', '3.2']) {
    await p.fill('#shift-number', invalid);
    assert.equal(await p.inputValue('#shift-number'), invalid);
    assert.ok(await p.isVisible('[role=alert]'));
  }
  await p.fill('#shift-number', '0');
  assert.ok(await p.isVisible('#step4-content'));
});

test('補数は全8ビット値で往復し、-128、桁あふれ、小数を扱う', async t => {
  const p = await lesson(t, 'complement', 'converter');
  const values = await p.evaluate(() => {
    const calculator = Object.create(ComplementCalculator.prototype);
    return Array.from({length:256}, (_, index) => {
      const bits = calculator.decimalToComplement(index - 128, 8);
      return [bits, calculator.complementToDecimal(bits)];
    });
  });
  values.forEach(([bits, value], index) => {
    assert.equal(value, index - 128);
    assert.equal(bits.length, 8);
  });
  await p.fill('#decimal-input', '-128');
  await p.click('#to-complement-btn');
  assert.match(await p.innerText('#complement-result'), /10000000/);
  for (const invalid of ['128', '-129', '3.2']) {
    await p.fill('#decimal-input', invalid);
    await p.click('#to-complement-btn');
    assert.ok(await p.isVisible('[role=alert]'));
  }
  await p.selectOption('#bit-length', '16');
  assert.equal(await p.getAttribute('#decimal-input', 'min'), '-32768');
  await p.fill('#decimal-input', '-32768');
  await p.press('#decimal-input', 'Enter');
  assert.match(await p.innerText('#complement-result'), /1000000000000000/);
  await p.click('[data-tab=calculator]');
  await p.fill('#calc-a', '127');
  await p.fill('#calc-b', '1');
  await p.click('#calc-complement-btn');
  assert.match(await p.innerText('#calc-complement-result'), /オーバーフロー/);
});

test('浮動小数点の丸め・符号付きゼロ・非正規化数・エラー復帰', async t => {
  const p = await lesson(t, 'floating-point', 'converter');
  for (const [format, input, expected] of [
    [32, '0.1', '0 01111011 10011001100110011001101'],
    [16, '-0', '1 00000 0000000000'],
    [16, '0.000000059604644775390625', '0 00000 0000000001'],
    [16, '1.9999', '0 10000 0000000000'],
    [16, '65504', '0 11110 1111111111'],
    [64, '0.1', '0 01111111011 1001100110011001100110011001100110011001100110011010']
  ]) {
    await p.selectOption('#bit-format', String(format));
    await p.fill('#fp-input', input);
    await p.click('#convert-btn');
    assert.ok((await p.innerText('#conversion-results')).includes(expected), input);
  }
  for (const invalid of ['', '1abc', '1e999']) {
    await p.fill('#fp-input', invalid);
    await p.click('#convert-btn');
    assert.ok(await p.isVisible('[role=alert]'));
  }
  await p.check('[name=input-type][value=binary]');
  await p.fill('#fp-input', '-11.01');
  await p.click('#convert-btn');
  assert.match(await p.innerText('#verification'), /-3\.25/);
});

for (const [name, answers] of Object.entries({
  'data-size': ['8', '6', '32000'],
  'base-conversion': ['13', '1111', '26'],
  'logical-operations': ['1001', '1110', '0110', '0101'],
  'shift-operation': ['48', '14', '101100', '4', '60'],
  'complement': ['11111001', '-3', '00000001', '11111011'],
  'floating-point': ['128', '126', 'all0']
})) {
  test(name + ' の全問で正答・誤答を判定する', async t => {
    const p = await lesson(t, name, 'quiz');
    const prefix = name === 'floating-point' ? '#fp-' : '#';
    for (const [i, answer] of answers.entries()) {
      const suffix = '-q' + (i + 1);
      const input = p.locator(prefix + 'answer' + suffix);
      const result = p.locator(prefix + 'result' + suffix);
      for (const correct of [false, true]) {
        if (answer === 'all0') await input.selectOption(correct ? answer : 'all1');
        else await input.fill(correct ? answer : answer + '.5');
        await p.click(prefix + 'check' + suffix);
        assert.equal(await result.locator('.alert-success').count(), Number(correct));
      }
    }
  });
}

test('全分野でラベル・横幅・ダーク切替と保持を確認する', async t => {
  const p = await open(t, '', 390);
  await p.emulateMedia({ colorScheme: 'light' });
  await p.waitForSelector('html[data-theme=light]');
  await p.click('#theme-toggle');
  const selected = await p.locator('html').getAttribute('data-theme');
  assert.equal(selected, 'dark');
  const links = await p.locator('.topic').evaluateAll(items => items.map(item => item.href));
  assert.equal(links.length, 6);
  for (const link of links) {
    await p.goto(link);
    assert.equal(await p.locator('html').getAttribute('data-theme'), selected);
    for (const tab of await p.locator('[data-tab]').all()) {
      await tab.click();
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('input,select,button')]
        .filter(el => el.offsetWidth && !el.labels?.length && !el.getAttribute('aria-label') && !el.textContent.trim())
        .map(el => el.id)), []);
    }
  }
});

test('16/32/64ビットの丸めをブラウザのDataViewと照合する', async t => {
  const p = await lesson(t, 'floating-point', 'converter');
  const differences = await p.evaluate(() => {
    const view = new DataView(new ArrayBuffer(8));
    const errors = [];
    for (const width of [16, 32, 64]) {
      const spec = window.floatingPointConverter.getFormatSpec(width);
      for (const power of [-25, -24, -15, -14, -1, 0, 7, 13]) {
        for (let k = -31; k <= 31; k++) {
          const value = k * 2 ** (power - 3);
          const result = encodeFloat(String(value), false, spec);
          const actual = String(result.sign) + result.exponent.toString(2).padStart(spec.exponentBits, '0')
            + result.fraction.toString(2).padStart(spec.mantissaBits, '0');
          view['setFloat' + width](0, value);
          const expected = [...new Uint8Array(view.buffer, 0, width / 8)]
            .map(n => n.toString(2).padStart(8, '0')).join('');
          if (actual !== expected) errors.push([width, value, actual, expected]);
        }
      }
    }
    return errors;
  });
  assert.deepEqual(differences, []);
});

test('符号付きの桁あふれと、9桁目への繰り上がりを区別する', async t => {
  const p = await lesson(t, 'complement', 'calculator');
  for (const [a, op, b, value, bits, carry, overflow] of [
    [127, 'add', 1, -128, '10000000', 0, true],
    [-1, 'add', 1, 0, '00000000', 1, false],
    [-128, 'sub', 1, 127, '01111111', 1, true],
    [0, 'sub', -128, -128, '10000000', 0, true],
    [-128, 'sub', -128, 0, '00000000', 1, false],
  ]) {
    await p.fill('#calc-a', String(a));
    await p.selectOption('#calc-op', op);
    await p.fill('#calc-b', String(b));
    await p.press('#calc-b', 'Enter');
    const text = await p.innerText('#calc-complement-result');
    assert.doesNotMatch(text, /\$\{/);
    assert.ok(text.includes('符号付き8ビットの値') && text.includes(bits));
    assert.equal(await p.innerText('#signed-result'), String(value));
    assert.ok(text.includes('9桁目への繰り上がりは ' + carry));
    assert.ok(text.includes(overflow ? 'オーバーフローあり' : 'オーバーフローなし'));
  }
});
