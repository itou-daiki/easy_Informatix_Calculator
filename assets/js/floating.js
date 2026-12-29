// 浮動小数点数の実装（16bit/32bit/64bit対応、負の数対応）

class FloatingPointConverter {
    constructor() {
        this.inputValue = '0.1015625';
        this.inputType = 'decimal';
        this.bitFormat = 32;
        this.init();
    }

    init() {
        this.setupEventListeners();

    }

    setupEventListeners() {
        const inputValue = document.getElementById('fp-input');
        const inputType = document.querySelectorAll('input[name="input-type"]');
        const bitFormat = document.getElementById('bit-format');
        const convertBtn = document.getElementById('convert-btn');

        if (inputValue) {
            inputValue.addEventListener('input', (e) => {
                this.inputValue = e.target.value;
            });
        }

        inputType.forEach(radio => {
            radio.addEventListener('change', (e) => {
                this.inputType = e.target.value;
                this.updateInputPlaceholder();
            });
        });

        if (bitFormat) {
            bitFormat.addEventListener('change', (e) => {
                this.bitFormat = parseInt(e.target.value);
            });
        }

        if (convertBtn) {
            convertBtn.addEventListener('click', () => {
                this.convert();
            });
        }
    }

    updateInputPlaceholder() {
        const input = document.getElementById('fp-input');
        if (!input) return;

        if (this.inputType === 'decimal') {
            input.placeholder = '例: 0.1015625, -3.14, 2.5';
            this.inputValue = '0.1015625';
        } else {
            input.placeholder = '例: 0.0001101, 11.01';
            this.inputValue = '0.0001101';
        }
        input.value = this.inputValue;
    }

    getFormatSpec(bitFormat) {
        const specs = {
            16: { exponentBits: 5, mantissaBits: 10, bias: 15, name: '半精度' },
            32: { exponentBits: 8, mantissaBits: 23, bias: 127, name: '単精度' },
            64: { exponentBits: 11, mantissaBits: 52, bias: 1023, name: '倍精度' }
        };
        return specs[bitFormat];
    }


    convert() {
        const input = document.getElementById('fp-input').value.trim();
        clearResult('conversion-results');
        try {
            const spec = this.getFormatSpec(this.bitFormat);
            const result = encodeFloat(input, this.inputType === 'binary', spec);
            this.displayResults(result, spec);
        } catch (error) {
            showInputError('conversion-results', error.message);
        }
    }

    displayResults(result, spec) {
        const { sign, exponent, fraction, power, rounded, carry, exact, binary, value, source, error } = result;
        const zero = exponent === 0 && fraction === 0n;
        const subnormal = exponent === 0 && !zero;
        const e = exponent.toString(2).padStart(spec.exponentBits, '0');
        const f = fraction.toString(2).padStart(spec.mantissaBits, '0');
        const steps = [
            ['符号を決める', (sign ? '負の符号があるため' : '負の符号がないため') + '、符号部は ' + sign + ' です。'],
            ['2進数で大きさを表す', power === null ? '0 は正規化しません。' :
                '絶対値を正規化すると ' + binary + ' × 2^(' + power + ') です。'],
            ['仮数を丸める', '仮数部は ' + spec.mantissaBits + ' ビットです。' +
                (exact ? 'この値はそのまま表せます。' :
                    (result.tie
                        ? `ちょうど中間です。残す部分の末尾が ${result.lastBit} なので、末尾を 0 にするために`
                        : `切り捨てる部分は、この桁の重みの半分より${rounded ? '大きい' : '小さい'}ので、`) +
                    (rounded ? '最後の桁に 1 を加えます。' : '残りの桁を切り捨てます。')) +
                (carry ? '桁上がりして指数が 1 増えます。' : '') +
                (result.toNormal ? '丸めによって絶対値が最小の正規化数になります。' : '')],
            ['指数部と仮数部を求める', zero ?
                (power === null ? 'ゼロは符号部を除く全ビットが 0 です。' : 'この精度ではゼロに丸められます。') :
                subnormal ? '非正規化数です。指数部はすべて 0 で、0.' + f + ' × 2^(' + (1 - spec.bias) + ') と読みます。' :
                '指数にバイアスを加えると ' + (exponent - spec.bias) + ' + ' + spec.bias + ' = ' + exponent +
                    ' です。仮数の先頭の 1 は保存しません。']
        ];
        if (power !== null && Math.abs(power) <= 64) {
            const digits = binary.replace('.', '');
            const point = power + 1;
            const expanded = point <= 0 ? '0.' + '0'.repeat(-point) + digits
                : digits.length > point ? digits.slice(0, point) + '.' + digits.slice(point)
                : digits.padEnd(point, '0');
            steps[1][1] = '2進数の絶対値は ' + expanded + ' です。' + steps[1][1];
        }
        const list = document.getElementById('conversion-steps');
        list.replaceChildren();
        steps.forEach(([title, detail], i) => {
            const row = document.createElement('section');
            row.className = 'step-card';
            const heading = document.createElement('h4');
            heading.textContent = (i + 1) + '. ' + title;
            const text = document.createElement('p');
            text.textContent = detail;
            row.append(heading, text);
            list.append(row);
        });
        document.getElementById('final-result').innerHTML = `
            <p>${spec.name}（${this.bitFormat} ビット）</p>
            <div class="float-bits font-mono"><span>${sign}</span> <span>${e}</span> <span>${f}</span></div>
            <p>左から符号部（1）、指数部（${spec.exponentBits}）、仮数部（${spec.mantissaBits}）</p>`;
        const verification = document.getElementById('verification');
        verification.textContent = '元の値（10進数） ' + source + '\n変換後の値（10進数） ' + value +
            '\n絶対誤差 ' + error;
        document.getElementById('conversion-results').classList.remove('hidden');
    }
}

// 入力を整数の比として扱い、目的の精度で一度だけ丸める。
// 10進の指数表記と2進の小数は、各桁を検証してから変換する。
function encodeFloat(input, binaryInput, spec) {
    const pattern = binaryInput
        ? /^([+-]?)([01]+(?:\.[01]*)?|\.[01]+)$/
        : /^([+-]?)([0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE]([+-]?\d+))?$/;
    const parsed = pattern.exec(input);
    if (!parsed || input.length > 1200) {
        throw new Error(binaryInput ? '2進数を半角で入力してください（例 -1.01）。'
            : '10進数を半角で入力してください（例 0.1、-3.25、1e-5）。');
    }
    const sign = Number(parsed[1] === '-');
    const [whole, decimals = ''] = parsed[2].split('.');
    const scale = decimals.length - Number(parsed[3] || 0);
    if (Math.abs(scale) > 1600) throw new Error('指数が大きすぎます。値を確かめてください。');
    const radix = binaryInput ? 2n : 10n;
    const number = BigInt((binaryInput ? '0b' : '') + whole + decimals);
    const n = number * radix ** BigInt(Math.max(-scale, 0));
    const d = radix ** BigInt(Math.max(scale, 0));
    const { bias, mantissaBits } = spec;
    const unit = 1n << BigInt(mantissaBits);
    const power = n === 0n ? null : binaryPower(n, d);
    let offset = Math.max(power ?? 1 - bias, 1 - bias) - mantissaBits;
    const numerator = n << BigInt(Math.max(-offset, 0));
    const denominator = d << BigInt(Math.max(offset, 0));
    let stored = numerator / denominator;
    const remainder = numerator % denominator;
    const tie = 2n * remainder === denominator;
    const lastBit = Number(stored % 2n);
    const rounded = 2n * remainder > denominator || (tie && lastBit === 1);
    const toNormal = rounded && stored === unit - 1n;
    if (rounded) stored++;
    const carry = stored === 2n * unit;
    if (carry) { stored = unit; offset++; }
    const exponent = stored < unit ? 0 : offset + mantissaBits + bias;
    if (exponent >= 2 ** spec.exponentBits - 1) {
        throw new Error('この精度で表せる有限の範囲を超えます。値やビット数を変えてください。');
    }
    const fraction = stored % unit;
    const decoded = stored << BigInt(Math.max(offset, 0));
    const divisor = 1n << BigInt(Math.max(-offset, 0));
    const delta = decoded * d - n * divisor;
    const prefix = sign ? '-' : '';
    // 展開表示では整数部の途中に省略記号を置かない。小数点の右も1桁以上残す。
    const limit = Math.max(mantissaBits + 3, power !== null && power <= 64 ? power + 1 : 0);
    return {
        sign, exponent, fraction, power, rounded, carry, tie, lastBit, toNormal, exact: remainder === 0n,
        binary: power === null ? '0' : normalizedDigits(n, d, power, limit),
        source: prefix + decimalDigits(n, d),
        value: prefix + decimalDigits(decoded, divisor),
        error: decimalDigits(delta < 0n ? -delta : delta, d * divisor)
    };
}

function binaryPower(n, d) {
    const guess = n.toString(2).length - d.toString(2).length;
    return (n << BigInt(Math.max(-guess, 0))) < (d << BigInt(Math.max(guess, 0))) ? guess - 1 : guess;
}

function normalizedDigits(n, d, power, limit) {
    let rest = n << BigInt(Math.max(-power, 0));
    const divisor = d << BigInt(Math.max(power, 0));
    rest -= divisor;
    let digits = '';
    while (rest && digits.length < limit) {
        rest *= 2n;
        digits += rest / divisor;
        rest %= divisor;
    }
    return '1.' + (digits || '0') + (rest ? '…' : '');
}

// ごく小さい値や丸め誤差が 0 と表示されないよう、先頭の有効桁まで割り算を続ける。
function decimalDigits(n, d) {
    const integer = n / d;
    let rest = n % d;
    if (!rest) return String(integer);
    let digits = '';
    let count = 0;
    while (rest && count < 20) {
        rest *= 10n;
        const digit = rest / d;
        if (count || digit) count++;
        digits += digit;
        rest %= d;
    }
    return integer + '.' + digits + (rest ? '…' : '');
}

// 浮動小数点数の練習問題管理
class FloatingQuizManager {
    constructor() {
        this.quizzes = [
            {
                id: 'q1',
                getAnswer: () => document.getElementById('fp-answer-q1')?.value?.trim(),
                correct: '128',
                explanation: '2.0 = 1.0 × 2¹ なので、指数は1。バイアス付き指数 = 1 + 127 = 128'
            },
            {
                id: 'q2',
                getAnswer: () => document.getElementById('fp-answer-q2')?.value?.trim(),
                correct: '126',
                explanation: '0.5 = 1.0 × 2⁻¹ なので、指数は-1。バイアス付き指数 = -1 + 127 = 126'
            },
            {
                id: 'q3',
                getAnswer: () => document.getElementById('fp-answer-q3')?.value,
                correct: 'all0',
                explanation: '無限大: 指数部がすべて1、仮数部がすべて0。仮数部が0でない場合はNaN（非数）になります。符号部で+∞(0)と-∞(1)を区別します。'
            }
        ];
        this.init();
    }

    init() {
        this.quizzes.forEach(quiz => {
            const checkBtn = document.getElementById(`fp-check-${quiz.id}`);
            if (checkBtn) {
                checkBtn.addEventListener('click', () => this.checkAnswer(quiz));
            }
        });
    }

    checkAnswer(quiz) {
        const answer = quiz.getAnswer();
        const resultDiv = document.getElementById(`fp-result-${quiz.id}`);
        if (!resultDiv) return;

        if (!answer) {
            resultDiv.innerHTML = `
                <div class="alert alert-warning">
                    <p class="font-bold">回答を入力してください</p>
                </div>
            `;
            return;
        }

        const isCorrect = answer === quiz.correct;

        resultDiv.innerHTML = `
            <div class="alert ${isCorrect ? 'alert-success' : 'alert-warning'}">
                <p class="font-bold mb-2">${isCorrect ? '正解です！' : '不正解です'}</p>
                <p class="text-sm">${quiz.explanation}</p>
                ${!isCorrect ? `<p class="text-sm mt-2">正解: ${quiz.correct === 'all0' ? 'すべて0' : quiz.correct}</p>` : ''}
            </div>
        `;
    }
}

// ページ読み込み時の初期化
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('fp-input')) {
        window.floatingPointConverter = new FloatingPointConverter();
    }

    // 練習問題の初期化
    if (document.getElementById('fp-check-q1')) {
        window.floatingQuizManager = new FloatingQuizManager();
    }

    // タブマネージャーの初期化
    if (document.getElementById('floating-tabs')) {
        new TabManager('floating-tabs');
    }
});
