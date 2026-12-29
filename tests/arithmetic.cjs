// ブラウザの初期化を省き、教材で使う計算を別の表現・計算方法と照合する。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');

function load(name, exports) {
    const code = ['radix', name].map(file => readFileSync(join(__dirname, '../assets/js', file + '.js'), 'utf8')).join('\n');
    return runInNewContext(code + '\n;(' + exports + ')', { document: { addEventListener() {} } });
}

test('基数ごとの余りを右端から並べると整数表記と一致し、各行の商と余りで元に戻る', () => {
    const stepsFor = load('base', 'divisionSteps');
    const values = new Set(Array.from({ length: 4096 }, (_, value) => value));
    for (let power = 12; power <= 53; power++) {
        for (const delta of [-1, 0, 1]) {
            const value = 2 ** power + delta;
            if (Number.isSafeInteger(value)) values.add(value);
        }
    }
    for (const base of [2, 8, 16]) {
        for (const value of values) {
            const steps = stepsFor(value, base);
            const expected = BigInt(value).toString(base).toUpperCase();
            assert.equal(steps.length, expected.length);
            let current = value;
            for (const [i, row] of steps.entries()) {
                assert.equal(row.dividend, current);
                assert.equal(row.digit, expected.at(-1 - i));
                assert.equal(row.remainder, parseInt(row.digit, base));
                assert.equal(BigInt(row.quotient) * BigInt(base) + BigInt(row.remainder), BigInt(current));
                current = row.quotient;
            }
            assert.equal(current, 0);
        }
    }
});

const signed = load('complement', 'Object.create(ComplementCalculator.prototype)');

test('1〜16桁の全ビット列を符号拡張した値と照合し、同じ幅で戻せる', () => {
    for (let width = 1; width <= 16; width++) {
        for (let raw = 0; raw < 2 ** width; raw++) {
            const bits = raw.toString(2).padStart(width, '0');
            const expected = Number(BigInt.asIntN(width, BigInt(raw)));
            assert.equal(signed.complementToDecimal(bits), expected);
            assert.equal(signed.decimalToComplement(expected, width), bits);
        }
    }
});

test('全8ビットの和と差で下位8桁・符号・各桁への繰り上がりを検算する', () => {
    for (let a = -128; a < 128; a++) {
        for (let b = -128; b < 128; b++) {
            const left = signed.decimalToComplement(a, 8);
            const right = signed.decimalToComplement(b, 8);
            for (const sub of [false, true]) {
                const operand = sub ? signed.addOne(signed.getOnesComplement(right)) : right;
                const sum = signed.addBinary(left, operand, 8);
                const exact = sub ? a - b : a + b;
                const stored = Int8Array.of(exact)[0];
                assert.equal(signed.complementToDecimal(sum.bits), stored);
                assert.equal(sum.bits, Uint8Array.of(exact)[0].toString(2).padStart(8, '0'));
                const [x, y] = Uint8Array.of(a, sub ? -b : b);
                assert.equal(sum.carry, Number(x + y > 255));
                for (let i = 0; i < 8; i++) {
                    const modulus = 2 ** i;
                    const carry = (x % modulus) + (y % modulus) >= modulus;
                    assert.equal(sum.incoming[7 - i], carry ? '1' : '0');
                }
            }
        }
    }
});

const { encodeFloat, formats } = load('floating',
    '{ encodeFloat, formats: Object.create(FloatingPointConverter.prototype) }');

function bitsFor(input, width) {
    const spec = formats.getFormatSpec(width);
    const result = encodeFloat(input, false, spec);
    return String(result.sign) + result.exponent.toString(2).padStart(spec.exponentBits, '0')
        + result.fraction.toString(2).padStart(spec.mantissaBits, '0');
}

// k / 2^n を十進文字列に正確に展開する。Numberを経由した二重丸めを避ける。
function dyadic(k, n) {
    const digits = (k * 5n ** BigInt(n)).toString().padStart(n + 1, '0');
    return digits.slice(0, -n) + '.' + digits.slice(-n);
}

for (const [width, precision, tiny] of [[16,10,24], [32,23,149], [64,52,1074]]) {
    test(width + 'ビットの正負ゼロ・非正規化・最小正規化・1と2の境界で偶数側に丸める', () => {
        const one = 1n << BigInt(precision);
        const exponent = (1n << BigInt(width - precision - 2)) - 1n;
        // 隣り合う正数の中点を挟む3点。整数で表したビット列の偶奇で期待値を決める。
        for (const [k, power, lower] of [
            [0n, tiny, 0n], [1n, tiny, 1n], [one - 1n, tiny, one - 1n],
            [one, precision, exponent * one], [one + 1n, precision, exponent * one + 1n],
            [2n * one - 1n, precision, (exponent + 1n) * one - 1n]
        ]) {
            for (const sign of ['', '-']) {
                for (const offset of [1n, 2n, 3n]) {
                    const input = sign + dyadic(4n * k + offset, power + 2);
                    const nearest = offset === 2n ? lower + lower % 2n : lower + offset / 3n;
                    const expected = (sign ? '1' : '0') + nearest.toString(2).padStart(width - 1, '0');
                    assert.equal(bitsFor(input, width), expected);
                }
            }
        }
        const max = ((2n * one - 1n) << (exponent - BigInt(precision)));
        const threshold = max + (1n << (exponent - BigInt(precision) - 1n));
        const last = '0' + '1'.repeat(width - precision - 2) + '0' + '1'.repeat(precision);
        assert.equal(bitsFor(String(max), width), last);
        assert.equal(bitsFor(String(threshold - 1n), width), last);
        assert.throws(() => bitsFor(String(threshold), width), /有限/);
        assert.equal(bitsFor('-0', width), '1' + '0'.repeat(width - 1));
    });
}

test('半精度の中点のわずか上を倍精度に先に丸めない', () => {
    assert.equal(bitsFor('1.0004882812500000000000001', 16), '0011110000000001');
    assert.equal(bitsFor('1.0004882812499999999999999', 16), '0011110000000000');
});

test('幅と符号を変えても、同じビット列の読み・桁あふれ・加算の繰り上がりが一致する', () => {
    for (let bits = 1; bits <= 16; bits++) {
        const size = 2 ** bits;
        const high = size / 2;
        // 短い幅は全組み合わせ。長い幅では符号の境界と両端、その隣を必ず含める。
        const words = bits <= 6 ? Array.from({ length: size }, (_, i) => i)
            : [0, 1, 2, high - 2, high - 1, high, high + 1, size - 2, size - 1];
        for (const x of words) for (const y of words) {
            const read = (raw, withSign) => withSign ? Number(BigInt.asIntN(bits, BigInt(raw))) : raw;
            for (const withSign of [true, false]) for (const subtract of [false, true]) {
                const work = signed.calculateWord(read(x, withSign), read(y, withSign), subtract, bits, withSign);
                const rawSum = BigInt(x) + (subtract ? -BigInt(y) : BigInt(y));
                const low = BigInt.asUintN(bits, rawSum);
                assert.equal(work.sum.bits, low.toString(2).padStart(bits, '0'));
                const added = subtract ? BigInt.asUintN(bits, -BigInt(y)) : BigInt(y);
                assert.equal(work.sum.carry, Number(BigInt(x) + added >= BigInt(size)));
                for (let i = 0; i < bits; i++) {
                    const place = 2 ** i;
                    const carry = x % place + Number(added) % place >= place;
                    assert.equal(work.sum.incoming.at(-1 - i), carry ? '1' : '0');
                }
                for (const [view, sign] of [[work.current, withSign], [work.other, !withSign]]) {
                    const exact = read(x, sign) + (subtract ? -read(y, sign) : read(y, sign));
                    const stored = read(Number(low), sign);
                    assert.equal(view.result, exact);
                    assert.equal(view.stored, stored);
                    assert.equal(view.overflow, stored !== exact);
                }
                const { result, overflow } = work.current;
                if (overflow && (withSign || result >= 0)) {
                    const widened = BigInt.asUintN(bits + 1, BigInt(result));
                    assert.equal(work.extended, widened.toString(2).padStart(bits + 1, '0'));
                    assert.equal(work.extended.slice(1), work.sum.bits);
                } else {
                    assert.equal(work.extended, null);
                }
            }
        }
    }
});

test('小数部の全桁を位置の重みで足し戻し、打ち切り幅を有理数で検算する', () => {
    const { readRatio, fractionWork } = load('base', '{ readRatio, fractionWork }');
    for (let n = 0n; n < 1000n; n++) {
        const ratio = readRatio('0.' + String(n).padStart(3, '0'), 10);
        for (const base of [2, 8, 10, 16]) {
            const { tail, finite } = fractionWork(ratio, base);
            const actual = [...tail].reduce((a, digit) => a * BigInt(base) + BigInt(parseInt(digit, 16)), 0n);
            const difference = n * BigInt(base) ** BigInt(tail.length) - 1000n * actual;
            assert.equal(finite, base === 10 || n % 125n === 0n);
            if (finite) assert.equal(difference, 0n);
            else {
                assert.equal(tail.length, 12);
                assert.ok(difference > 0n && difference < 1000n);
            }
        }
    }
});

test('記録時間と単位の境界を二進の丸めを介さずに保つ', () => {
    const { timedCount, convertSize } = load('data', '{ timedCount, convertSize }');
    for (const rate of [24, 30, 60, 120, 8000, 22050, 44100, 48000]) {
        for (let ms = 1; ms <= 1000; ms++) {
            const duration = (ms / 1000).toString();
            const expected = ms * rate;
            assert.equal(timedCount(duration, rate).count, expected % 1000 ? null : BigInt(expected / 1000));
        }
    }
    assert.equal(convertSize('0.1', 'si-mb', 'byte').result, '100,000 Byte');
    assert.equal(convertSize('0.1', 'mb', 'byte').result, '104,857.6 Byte');
    assert.equal(convertSize('0', 'tb', 'bit').result, '0 bit');
    assert.equal(convertSize('1e', 'tb', 'bit'), null);
});
