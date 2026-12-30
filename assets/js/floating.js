// 浮動小数点数の実装（16bit/32bit/64bit対応、負の数対応）

class FloatingPointConverter {
    constructor() {
        const input = document.getElementById('fp-input');
        const submit = document.getElementById('convert-btn');
        this.check = setupPrediction('conversion-results', 'round-feedback', submit, () => this.convert(true));
        submit.addEventListener('click', () => this.convert());

        // 入力途中の値も形式別に残す。別の形式が未入力なら、正確に書ける場合だけ移す。
        const drafts = new Map();
        let mode = this.inputBase();
        const guide = document.getElementById('fp-guide');
        const prompt = guide.textContent;
        document.querySelectorAll('[name="input-type"]').forEach(radio => {
            radio.addEventListener('change', () => {
                drafts.set(mode, input.value);
                const current = input.value.trim();
                const other = equivalentInput(current, mode);
                mode = this.inputBase();
                input.placeholder = mode === 2 ? '例 0.101、-1.01' : '例 0.625、-3.25';
                input.value = drafts.get(mode) ?? other;
                if (drafts.has(mode)) guide.textContent = `${mode}進数で前に入力した値に戻しました。`;
                else if (current && !other) guide.textContent = '有限桁でそのまま移せません。入力形式を戻すと元の値を確認できます。';
                else guide.textContent = other ? '同じ値を別の表記で入力欄に移しました。' : input.placeholder;
            });
        });
        input.addEventListener('input', () => {
            guide.textContent = mode === 2 ? '小数点の右は順に 1/2、1/4、1/8 の位です。'
                : ['0.1', '0.625', ''].includes(input.value.trim()) ? prompt
                : '仮数部に残す最後の桁と、その右の桁に注目しよう。';
        });
    }

    inputBase() {
        return document.querySelector('[name="input-type"]:checked').value === 'binary' ? 2 : 10;
    }
    getFormatSpec(bitFormat) {
        const specs = {
            16: { exponentBits: 5, mantissaBits: 10, bias: 15, name: '半精度' },
            32: { exponentBits: 8, mantissaBits: 23, bias: 127, name: '単精度' },
            64: { exponentBits: 11, mantissaBits: 52, bias: 1023, name: '倍精度' }
        };
        return specs[bitFormat];
    }


    convert(reveal = false) {
        const input = document.getElementById('fp-input').value.trim();
        const width = Number(document.getElementById('bit-format').value);
        const spec = this.getFormatSpec(width);
        const base = this.inputBase();
        clearResult('conversion-results');
        let result;
        try {
            result = encodeFloat(input, base === 2, spec);
        } catch (error) {
            showInputError('conversion-results', error.message);
            return;
        }
        const guess = document.getElementById('round-guess').value;
        const hint = guess && guess !== result.direction ? roundingHint(result, spec) : '';
        if (!this.check(hint, reveal, '残す桁の右と、数の符号を使って理由を説明しよう。')) return;
        this.displayResults(result, spec, input, base, width);
    }

    displayResults(result, spec, input, base, width) {
        const { sign, exponent, fraction, power, rounded, carry, exact, binary, value, source, error } = result;
        const zero = exponent === 0 && fraction === 0n;
        const e = exponent.toString(2).padStart(spec.exponentBits, '0');
        const f = fraction.toString(2).padStart(spec.mantissaBits, '0');
        const outcome = { equal: '元の値と同じ', greater: '元の値より大きい', less: '元の値より小さい' };
        const final = document.getElementById('final-result');
        final.innerHTML = `<p class="float-origin"><strong>${spec.name}（${width}ビット）</strong> 入力 ${input}（${base}進数）</p>
            <div class="float-bits font-mono"><span data-field="符号">${sign}</span> <span data-field="指数部・${e.length}桁">${e}</span> <span data-field="仮数部・${f.length}桁">${f.replace(/(.{4})(?=.)/g, '<b>$1</b><wbr>')}</span></div>`;
        const verification = document.getElementById('verification');
        verification.innerHTML = `<strong>${outcome[result.direction]}</strong>`;
        for (const [label, number] of [['元の値（10進数）', source], ['変換後の値（10進数）', value], ['絶対誤差', error]]) {
            const row = document.createElement('div');
            row.append(label + ' ');
            const digits = document.createElement('code');
            digits.textContent = number;
            if (number.length > 36) {
                const details = document.createElement('details');
                const summary = document.createElement('summary');
                summary.textContent = scientificPreview(number) + '（全桁を表示）';
                details.append(summary, digits);
                row.append(details);
            } else row.append(digits);
            verification.append(row);
        }

        let magnitude = '0 は正規化しません。';
        if (power !== null) {
            const digits = binary.replace('.', '');
            const point = power + 1;
            const expanded = point <= 0 ? '0.' + '0'.repeat(-point) + digits
                : digits.length > point ? digits.slice(0, point) + '.' + digits.slice(point)
                : digits.padEnd(point, '0');
            const expansion = power !== 0 && Math.abs(power) <= 64 && expanded.length <= 36 ? expanded + ' → ' : '';
            magnitude = expansion + binary + ' × 2^(' + power + ')';
            if (!result.finiteBinary) magnitude += '（循環）';
            else if (binary.includes('…')) magnitude += '（有限小数の一部を省略）';
        }
        const choice = exact ? '残りはすべて 0 なので、そのまま表せます。'
            : (result.tie ? `ちょうど中間です。残す部分の末尾が ${result.lastBit} なので、偶数側へ`
                : `次のビットは ${result.nextBit}。残りは最下位の重みの半分より${rounded ? '大きい' : '小さい'}ので、`)
            + (rounded ? '末尾に 1 を加えます。' : '切り捨てます。')
            + (carry ? '桁上がりして指数が 1 増えます。' : '')
            + (result.toNormal ? '絶対値が最小の正規化数になります。' : '');
        const exponentNote = zero ? (power === null ? '指数部・仮数部はすべて 0。' : 'この精度ではゼロに丸められます。')
            : exponent === 0 ? `非正規化数です。0.${f} × 2^(${1 - spec.bias}) と読みます。`
            : `指数にバイアスを足すと ${exponent - spec.bias} + ${spec.bias} = ${exponent}。先頭の 1 は保存しません。`;
        const list = document.getElementById('conversion-steps');
        list.replaceChildren();
        for (const [title, text] of [
            [`1　絶対値を2進数にする（符号部 ${sign}）`, magnitude],
            [`2　仮数部を ${spec.mantissaBits} 桁に丸める`, choice],
            ['3　指数部を決める', exponentNote]
        ]) {
            const row = document.createElement('section');
            const heading = document.createElement('h4');
            heading.textContent = title;
            const p = document.createElement('p');
            p.textContent = text;
            row.append(heading);
            if (text === choice && !exact) {
                const track = document.createElement('div');
                track.className = 'round-track';
                track.innerHTML = `<span>残す末尾<b>${result.lastBit}</b></span>
                    <span>次の桁<b>${result.nextBit}</b></span>
                    <span>その右<strong>${result.tie ? '全て0' : '1あり'}</strong></span>
                    <span>丸め後の末尾<b>${f.at(-1)}</b></span>`;
                row.append(track);
            }
            row.append(p);
            list.append(row);
        }
        document.getElementById('conversion-results').classList.remove('hidden');
    }
}

function equivalentInput(input, base) {
    const ratio = readRatio(input, base, true);
    if (!ratio) return '';
    const { sign, n, d } = ratio;
    const prefix = sign ? '-' : '';
    if (base === 2) return prefix + decimalDigits(n, d);
    if (!terminates(n, d, 2)) return '';
    const whole = (n / d).toString(2);
    let rest = n % d;
    let tail = '';
    while (rest) {
        rest *= 2n;
        tail += rest / d;
        rest %= d;
    }
    const binary = prefix + whole + (tail ? '.' + tail : '');
    return binary.length <= 1200 ? binary : '';
}

function scientificPreview(number) {
    const abs = number.replace('-', '');
    const digits = abs.replace('.', '');
    const start = digits.search(/[1-9]/);
    const power = abs.split('.')[0].length - start - 1;
    if (power >= -6 && power < 15) return number.slice(0, 23) + '…';
    return (number.startsWith('-') ? '-' : '') + digits[start] + '.' + digits.slice(start + 1, start + 10) + '… × 10^(' + power + ')';
}

function roundingHint(result, spec) {
    const sign = result.sign ? '負の数では、絶対値と数の大小の関係はどうなる？' : '';
    if (result.exact) return '保存する桁より右に 1 はある？ すべて 0 なら値は変わるかな？';
    const boundary = result.tie ? `ちょうど中間。残す部分の末尾は ${result.lastBit}。偶数側はどちら？`
        : `残す桁の次は ${result.nextBit}。最下位の重みの半分と比べよう。`;
    return `仮数部は ${spec.mantissaBits} 桁。${boundary}${sign}`;
}

// 入力を整数の比として扱い、目的の精度で一度だけ丸める。
// 10進の指数表記と2進の小数は、各桁を検証してから変換する。
function encodeFloat(input, binaryInput, spec) {
    const ratio = readRatio(input, binaryInput ? 2 : 10, true);
    if (!ratio) {
        throw new Error(binaryInput ? '2進数を半角で入力してください（例 -1.01）。'
            : '10進数と指数を確かめてください（例 0.1、-3.25、1e-5）。');
    }
    const { n, d, sign } = ratio;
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
        direction: delta === 0n ? 'equal' : (delta > 0n) !== Boolean(sign) ? 'greater' : 'less',
        nextBit: Number(2n * remainder / denominator),
        finiteBinary: terminates(n, d, 2),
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
