// 2の補数学習アプリ

function wordRange(bits, signed) {
    const limit = 2 ** (signed ? bits - 1 : bits);
    return { min: signed ? -limit : 0, max: limit - 1, mode: signed ? '符号付き' : '符号なし' };
}

function suggestFormat(a, b, bits, signed) {
    // 入力した2数をどちらも保てる設定を、今の幅から順に探す。
    for (let width = bits; width <= 16; width++) {
        for (const withSign of [signed, !signed]) {
            const { min, max, mode } = wordRange(width, withSign);
            if (a >= min && a <= max && b >= min && b <= max) {
                return `${mode}${width}ビットなら両方の値を入力できます。`;
            }
        }
    }
    return '16ビットでも両方を表せません。入力値を見直してください。';
}

function sumHint(guess, a, addend, sum, signed = true) {
    if (!guess) return '';
    const bits = sum.bits.length;
    if (guess.length !== bits || !/^[01]+$/.test(guess)) {
        return `下位${bits}ビットを半角の0と1で書こう。左の0も含めて${bits}桁です。`;
    }
    for (let i = bits - 1; i >= 0; i--) {
        if (guess[i] === sum.bits[i]) continue;
        const position = signed && i === 0 ? '符号ビット' : (2 ** (bits - 1 - i)) + 'の位';
        return `右から${bits - i}桁目（${position}）を見直そう。${a[i]} + ${addend[i]} に右からの繰り上がり ${sum.incoming[i]} を足すと、この桁に残る数字は？`;
    }
    return '';
}

function fillWidths(select) {
    for (let bits = 1; bits <= 16; bits++) {
        select.add(new Option(bits + 'ビット', bits, bits === 8, bits === 8));
    }
}

function updateArithmeticFields() {
    const bits = Number(document.getElementById('calc-width').value);
    const signed = document.getElementById('calc-mode').value === 'signed';
    const { min, max, mode } = wordRange(bits, signed);
    for (const id of ['calc-a', 'calc-b']) {
        const field = document.getElementById(id);
        field.min = min;
        field.max = max;
    }
    const task = signed && bits === 8 && document.getElementById('calc-op').value === 'add'
        ? '127 + 1 と −1 + 1 を比べよう。' : '';
    document.getElementById('calc-guide').textContent = `${task}${mode}${bits}ビットの範囲（${min} 〜 ${max}）に答えは収まる？`;
    document.getElementById('guess-label').textContent = `下位${bits}ビットの予想`;
    document.getElementById('sum-guess').placeholder = `0と1で${bits}桁（任意）`;
    document.getElementById('carry-label').textContent = `${bits + 1}桁目への繰り上がり`;
}

// 同じ桁を見比べる。2の補数では、左端だけ重みの符号が変わる。
function bitReadings(binary, signedValue) {
    const high = 2 ** (binary.length - 1);
    const rest = parseInt(binary.slice(1) || '0', 2);
    const row = (name, weight, value) => `<tr>
        <th scope="row">${name}</th>
        <td>${binary[0]} × ${weight} + ${rest} = <strong>${value}₁₀</strong></td>
    </tr>`;
    return `<table class="bit-readings">
        <caption><code>${binary}</code><span>（${binary.length}ビット）</span></caption>
        <tbody>
            ${row('符号付き', `(−${high})`, signedValue)}
            ${row('符号なし', high, parseInt(binary, 2))}
        </tbody>
    </table>`;
}

class ComplementCalculator {
    constructor() {
        this.init();
    }

    init() {
        const bitLength = document.getElementById('bit-length');
        fillWidths(bitLength);
        const decimal = document.getElementById('decimal-input');
        const setRange = () => {
            const { min, max } = wordRange(Number(bitLength.value), true);
            decimal.min = min;
            decimal.max = max;
            decimal.labels[0].textContent = '10進数（' + decimal.min + ' ～ ' + decimal.max + '）';
        };
        bitLength.addEventListener('change', setRange);
        setRange();

        // 10進数→2の補数
        const toComplementBtn = document.getElementById('to-complement-btn');
        if (toComplementBtn) {
            toComplementBtn.addEventListener('click', () => this.toComplement());
        }

        // 2の補数→10進数
        const toDecimalBtn = document.getElementById('to-decimal-btn');
        if (toDecimalBtn) {
            toDecimalBtn.addEventListener('click', () => this.toDecimal());
        }

        // 加減算
        const calcBtn = document.getElementById('calc-complement-btn');
        fillWidths(document.getElementById('calc-width'));
        for (const id of ['calc-width', 'calc-mode', 'calc-op']) {
            document.getElementById(id).addEventListener('input', updateArithmeticFields);
        }
        updateArithmeticFields();
        this.check = setupPrediction('calc-complement-result', 'sum-feedback', calcBtn, () => this.calculate(true));
        if (calcBtn) {
            calcBtn.addEventListener('click', () => this.calculate());
        }

        // 練習問題
        this.initQuiz();
    }

    // 10進数を2の補数に変換
    decimalToComplement(decimal, bits) {
        if (decimal >= 0) {
            // 正の数はそのまま2進数に
            return decimal.toString(2).padStart(bits, '0');
        } else {
            // 負の数は2の補数表現
            const max = Math.pow(2, bits);
            const complement = max + decimal; // 例: 256 + (-5) = 251
            return complement.toString(2).padStart(bits, '0');
        }
    }

    // 2の補数を10進数に変換
    complementToDecimal(binary) {
        const bits = binary.length;
        const msb = binary[0];

        if (msb === '0') {
            // 正の数
            return parseInt(binary, 2);
        } else {
            // 負の数
            const max = Math.pow(2, bits);
            const value = parseInt(binary, 2);
            return value - max;
        }
    }

    // 1の補数を求める（ビット反転）
    getOnesComplement(binary) {
        return binary.split('').map(bit => bit === '0' ? '1' : '0').join('');
    }

    // 2進数に1を加算
    addOne(binary) {
        let result = '';
        let carry = 1;

        for (let i = binary.length - 1; i >= 0; i--) {
            const bit = parseInt(binary[i]);
            const sum = bit + carry;
            result = (sum % 2) + result;
            carry = Math.floor(sum / 2);
        }

        return result;
    }

    // 10進数→2の補数変換
    toComplement() {
        const decimal = readInteger('decimal-input');
        const bits = parseInt(document.getElementById('bit-length').value);

        const { min, max } = wordRange(bits, true);

        if (isNaN(decimal)) {
            showInputError('complement-result', '整数を入力してください');
            return;
        }

        if (decimal < min || decimal > max) {
            // この変換は符号付き。値を変えずに済む最小の幅を示す。
            for (let width = bits + 1; width <= 16; width++) {
                const range = wordRange(width, true);
                if (decimal >= range.min && decimal <= range.max) {
                    showInputError('complement-result',
                        `符号付き${bits}ビットの範囲は ${min} ～ ${max} です。「ビット数」を${width}ビットにすると ${decimal} を表せます。`);
                    return;
                }
            }
            const limit = wordRange(16, true);
            showInputError('complement-result',
                `最大の符号付き16ビットでも範囲は ${limit.min} ～ ${limit.max} です。入力値を見直してください。`);
            return;
        }

        const result = this.decimalToComplement(decimal, bits);
        this.displayComplementResult(decimal, result, bits);
    }

    // 2の補数→10進数変換
    toDecimal() {
        const binary = document.getElementById('binary-input').value.trim();

        if (!binary) {
            showInputError('decimal-result', '2進数を入力してください');
            return;
        }

        if (binary.length > 16) {
            showInputError('decimal-result', '入力は16桁までです。ビット数を確かめてください。');
            return;
        }
        if (!/^[01]+$/.test(binary)) {
            showInputError('decimal-result', '0と1のみで入力してください');
            return;
        }

        const decimal = this.complementToDecimal(binary);
        this.displayDecimalResult(binary, decimal);
    }

    // 同じ筆算を、符号付きと符号なしで読み分ける。引き算でも元のBを読み取る。
    calculateWord(a, b, subtract, bits, signed) {
        const binaryA = this.decimalToComplement(a, bits);
        const binaryB = this.decimalToComplement(b, bits);
        const addend = subtract ? this.addOne(this.getOnesComplement(binaryB)) : binaryB;
        const sum = this.addBinary(binaryA, addend, bits);
        const interpret = withSign => {
            const { min, max, mode } = wordRange(bits, withSign);
            const read = word => withSign ? this.complementToDecimal(word) : parseInt(word, 2);
            const left = read(binaryA);
            const right = read(binaryB);
            const result = subtract ? left - right : left + right;
            const operand = right < 0 ? `(${right})` : right;
            const expression = `${left} ${subtract ? '−' : '+'} ${operand} = ${result}`;
            return { min, max, mode, expression, result, stored: read(sum.bits), overflow: result < min || result > max };
        };
        const current = interpret(signed);
        // 2つの同じ幅の数の和・差は、符号なしの負の差を除き、1桁広げれば表せる。
        const extended = current.overflow && (signed || current.result >= 0)
            ? this.decimalToComplement(current.result, bits + 1) : null;
        return { bits, signed, subtract, binaryA, binaryB, addend, sum, current, other: interpret(!signed), extended };
    }

    calculate(reveal = false) {
        const a = readInteger('calc-a');
        const b = readInteger('calc-b');
        const bits = Number(document.getElementById('calc-width').value);
        const signed = document.getElementById('calc-mode').value === 'signed';
        const subtract = document.getElementById('calc-op').value === 'sub';
        const { min, max, mode } = wordRange(bits, signed);
        if (isNaN(a) || isNaN(b)) {
            showInputError('calc-complement-result', '整数を入力してください');
            return;
        }
        if (a < min || a > max || b < min || b > max) {
            const field = a < min || a > max ? 'A' : 'B';
            showInputError('calc-complement-result', `値${field} が${mode}${bits}ビットの範囲（${min} ～ ${max}）外です。${suggestFormat(a, b, bits, signed)}`);
            return;
        }
        const work = this.calculateWord(a, b, subtract, bits, signed);
        const { sum, binaryA, addend, current } = work;
        const guess = document.getElementById('sum-guess').value.trim();
        const range = document.getElementById('overflow-guess').value;
        const carry = document.getElementById('carry-guess').value;
        let hint = guess === work.extended
            ? `${bits + 1}桁で求めた${subtract ? '差' : '和'}は合っています。右から下位${bits}ビットだけを残すとどうなる？`
            : sumHint(guess, binaryA, addend, sum, signed);
        if (!hint && range && (range === 'yes') !== current.overflow) {
            hint = `桁あふれを見直そう。10進数で計算した答えは、${mode}${bits}ビットの範囲（${min} 〜 ${max}）に入る？`;
        }
        if (!hint && carry && Number(carry) !== sum.carry) {
            hint = `${bits + 1}桁目を見直そう。左端で ${binaryA[0]} + ${addend[0]} に右からの繰り上がり ${sum.incoming[0]} を足すと、2 以上になる？`;
        }
        if (!this.check(hint, reveal, `どこを直した？ 繰り上がりと${mode}${bits}ビットの範囲を区別して説明しよう。`)) return;
        this.displayCalculationResult(work);
    }

    addBinary(a, b, bits) {
        let incoming = '';
        let result = '';
        let carry = 0;

        for (let i = bits - 1; i >= 0; i--) {
            incoming = carry + incoming;
            const bitA = parseInt(a[i]);
            const bitB = parseInt(b[i]);
            const sum = bitA + bitB + carry;
            result = (sum % 2) + result;
            carry = Math.floor(sum / 2);
        }

        return { bits: result, carry, incoming };
    }

    // 2の補数変換結果表示
    displayComplementResult(decimal, binary, bits) {
        document.getElementById('complement-result').classList.remove('hidden');

        let stepsHtml = '';

        if (decimal >= 0) {
            stepsHtml = `
                <div class="step-card">
                    <p class="mb-3 text-gray-700 dark:text-gray-300">
                        <strong>${decimal}</strong> は0以上なので、そのまま${bits}ビットの2進数に変換します。
                    </p>
                    <div class="code-block">
${decimal}₁₀ = ${binary}₂
                    </div>
                </div>
            `;
        } else {
            // 負の数の場合はステップを表示
            const positive = Math.abs(decimal);
            const positiveBinary = positive.toString(2).padStart(bits, '0');
            const onesComp = this.getOnesComplement(positiveBinary);
            const twosComp = this.addOne(onesComp);

            stepsHtml = `
                <div class="space-y-4">
                    <div class="step-card">
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ1: 絶対値を符号なしの2進数で表す</h4>
                        <div class="code-block">
${positive}₁₀ = ${positiveBinary}₂
                        </div>
                    </div>

                    <div class="step-card">
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ2: ビット反転（1の補数）</h4>
                        <div class="code-block">
${positiveBinary} → ${onesComp}
                        </div>
                    </div>

                    <div class="step-card">
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ3: 1を加算（2の補数）</h4>
                        <div class="code-block">
  ${onesComp}<br>
+ ${'1'.padStart(bits, '0')}<br>
= ${twosComp}
                        </div>
                    </div>
                </div>
            `;
        }

        const html = bitReadings(binary, decimal) + stepsHtml;
        document.getElementById('complement-result').innerHTML = html;
    }

    // 10進数変換結果表示
    displayDecimalResult(binary, decimal) {
        document.getElementById('decimal-result').classList.remove('hidden');

        const isNegative = binary[0] === '1';
        let stepsHtml = '';

        if (!isNegative) {
            stepsHtml = `
                <div class="step-card">
                    <p class="mb-3 text-gray-700 dark:text-gray-300">
                        最上位ビットが <strong>0</strong> なので、符号付きでも符号なしでも同じ値です。
                    </p>
                    <div class="code-block">
${binary}₂ = ${decimal}₁₀
                    </div>
                </div>
            `;
        } else {
            // 負の数の場合
            const onesComp = this.getOnesComplement(binary);
            const temp = this.addOne(onesComp);
            const positive = parseInt(temp, 2);

            stepsHtml = `
                <div class="space-y-4">
                    <div class="step-card">
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ1: 符号付きで読むと負の数</h4>
                        <p class="text-gray-700 dark:text-gray-300">左端が1なので、2の補数から絶対値を求めます。</p>
                    </div>

                    <div class="step-card">
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ2: ビット反転</h4>
                        <div class="code-block">
${binary} → ${onesComp}
                        </div>
                    </div>

                    <div class="step-card">
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ3: 1を加算</h4>
                        <div class="code-block">
  ${onesComp}<br>
+ ${'1'.padStart(binary.length, '0')}<br>
= ${temp}
                        </div>
                    </div>

                    <div class="step-card">
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ4: 絶対値を符号なしで読み、負の符号をつける</h4>
                        <div class="code-block">
${temp}₂ = ${positive}₁₀<br>
元の値は −${positive} です。
                        </div>
                    </div>
                </div>
            `;
        }

        const html = bitReadings(binary, decimal) + stepsHtml;
        document.getElementById('decimal-result').innerHTML = html;
    }

    // 計算結果表示
    displayCalculationResult({ bits, signed, subtract, binaryA, binaryB, addend, sum, current, other, extended }) {
        const display = document.getElementById('calc-complement-result');
        const { min, max, mode, expression, result, stored, overflow } = current;
        const topWeight = signed ? min : 2 ** (bits - 1);
        const lower = parseInt(sum.bits.slice(1) || '0', 2);
        // 全行を一の位から4桁ずつ同じ位置で区切る。コピーした値に空白は含めない。
        const grouped = word => word.replace(/([01])(?=(?:[01]{4})+$)/g, '<span>$1</span>');
        const negation = subtract ? `
            <p class="mb-2"><strong>引く数を反転して 1 を加える</strong><br>
                B の <code>${binaryB}</code> を反転すると <code>${this.getOnesComplement(binaryB)}</code>。
                1 を加えた下位${bits}ビットは <code>${addend}</code> です。
                ${signed && this.complementToDecimal(binaryB) === min
                    ? `−(${min}) は ${-min} で、符号付き${bits}ビットには収まりません。` : ''}
            </p>` : '';
        let reason = `${result} は ${min} 〜 ${max} の範囲${overflow ? '外' : '内'}です。`;
        if (extended) {
            const why = signed ? `${result} を符号付きで表すには` : `${2 ** bits}の位に繰り上がるため、`;
            reason += `<br>${why}<code class="exact-bits"><span>${extended[0]}</span>${extended.slice(1)}</code> の${bits + 1}桁が必要です。
                下位${bits}桁だけを残すと <code>${sum.bits}</code>（${stored}）です。`;
        } else if (overflow) {
            reason += ` 符号なしでは桁数を増やしても負数を表せません。`;
        }
        display.innerHTML = `
            <div class="signed-summary">
                <div>数学上の計算結果<strong>${expression}</strong></div>
                <div>${mode}${bits}ビットの値<strong id="${signed ? 'signed' : 'unsigned'}-result">${stored}</strong></div>
            </div>
            <p class="alert ${overflow ? 'alert-error' : 'alert-success'}">
                <strong>桁あふれ・オーバーフロー${overflow ? 'あり' : 'なし'}</strong>　${reason}
            </p>
            <div class="signed-work">
                <table class="signed-sum${signed ? ' with-sign' : ''}${bits > 10 ? ' wide-word' : ''}">
                    <caption>${mode}${bits}ビットの筆算（右から左へ）</caption>
                    <tbody>
                        <tr class="carry-in"><th scope="row">右からの繰り上がり</th><td></td><td><code>${grouped(sum.incoming)}</code></td></tr>
                        <tr><th scope="row">値 A</th><td></td><td><code>${grouped(binaryA)}</code></td></tr>
                        <tr><th scope="row">${subtract ? `−B の下位${bits}桁` : '値 B'}</th><td>＋</td><td><code>${grouped(addend)}</code></td></tr>
                        <tr><th scope="row">下位${bits}ビット</th><td>＝</td><td><code>${grouped(sum.bits)}</code></td></tr>
                    </tbody>
                </table>
                <div>
                    ${negation}
                    <p><strong>${bits + 1}桁目への繰り上がりは ${sum.carry}</strong><br>
                        左端は ${binaryA[0]} + ${addend[0]} + ${sum.incoming[0]}（右から）= ${sum.carry * 2 + Number(sum.bits[0])}。
                        この桁に ${sum.bits[0]} を残します。</p>
                    <p class="mt-2"><strong>${signed ? '符号ビット' : '左端'}の重みは ${topWeight}</strong>　
                        ${sum.bits[0]} × ${signed ? `(${topWeight})` : topWeight} + ${lower} = ${stored}</p>
                </div>
            </div>
            <p class="other-reading">同じ A・B を<strong>${other.mode}</strong>で読むと ${other.expression}（${other.min} 〜 ${other.max} の範囲${other.overflow ? '外' : '内'}）。下位${bits}桁の値は ${other.stored} です。</p>`;
        display.classList.remove('hidden');
    }

    // 練習問題の初期化
    initQuiz() {
        // 問題1: -7 = 11111001
        const checkQ1 = document.getElementById('check-q1');
        if (checkQ1) {
            checkQ1.addEventListener('click', () => {
                const answer = document.getElementById('answer-q1').value.trim();
                const correct = '11111001';
                this.showQuizResult('result-q1', answer, correct,
                    '7の2進数: 00000111 → 反転: 11111000 → +1: 11111001');
            });
        }

        // 問題2: 11111101 = -3
        const checkQ2 = document.getElementById('check-q2');
        if (checkQ2) {
            checkQ2.addEventListener('click', () => {
                const answer = readInteger('answer-q2');
                const correct = -3;
                this.showQuizResult('result-q2', answer, correct,
                    'MSBが1なので負の数。反転: 00000010 → +1: 00000011 = 3 → -3');
            });
        }

        // 問題3: 00000101 + 11111100 = 00000001 (5 + (-4) = 1)
        const checkQ3 = document.getElementById('check-q3');
        if (checkQ3) {
            checkQ3.addEventListener('click', () => {
                const answer = document.getElementById('answer-q3').value.trim();
                const correct = '00000001';
                this.showQuizResult('result-q3', answer, correct,
                    '00000101(5) + 11111100(-4) = 00000001(1)。桁上がりは無視。');
            });
        }

        // 問題4: 10 - 15 = -5 = 11111011
        const checkQ4 = document.getElementById('check-q4');
        if (checkQ4) {
            checkQ4.addEventListener('click', () => {
                const answer = document.getElementById('answer-q4').value.trim();
                const correct = '11111011';
                this.showQuizResult('result-q4', answer, correct,
                    '10 - 15 = -5。5の2進数: 00000101 → 反転: 11111010 → +1: 11111011');
            });
        }
    }

    showQuizResult(elementId, answer, correct, explanation) {
        let hint = '';
        if (elementId === 'result-q2') {
            if (answer !== correct) hint = '左端の 1 の重みは −128。残り7桁の値を足そう。';
        } else {
            // 問1は7を反転して+1、問4は10に−15を加える。
            const [a, b] = {
                'result-q1': ['11111000', '00000001'],
                'result-q3': ['00000101', '11111100'],
                'result-q4': ['00001010', '11110001']
            }[elementId];
            hint = answer ? sumHint(answer, a, b, this.addBinary(a, b, 8)) : '0と1で8桁を書こう。';
        }
        showWorkedQuiz(elementId, correct, explanation, hint);
    }
}

// 初期化
document.addEventListener('DOMContentLoaded', () => {
    new ComplementCalculator();
});
