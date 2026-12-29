// 2の補数学習アプリ

function sumHint(guess, a, addend, sum) {
    if (!guess) return '';
    if (!/^[01]{8}$/.test(guess)) return '下位8ビットを半角の0と1で書こう。左の0も含めて8桁です。';
    for (let i = 7; i >= 0; i--) {
        if (guess[i] === sum.bits[i]) continue;
        const position = i === 0 ? '符号ビット' : (2 ** (7 - i)) + 'の位';
        return `右から${8 - i}桁目（${position}）を見直そう。${a[i]} + ${addend[i]} に右からの繰り上がり ${sum.incoming[i]} を足すと、この桁に残る数字は？`;
    }
    return '';
}

class ComplementCalculator {
    constructor() {
        this.init();
    }

    init() {
        const bitLength = document.getElementById('bit-length');
        const decimal = document.getElementById('decimal-input');
        const setRange = () => {
            const limit = 2 ** (Number(bitLength.value) - 1);
            decimal.min = String(-limit);
            decimal.max = String(limit - 1);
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

        const min = -(Math.pow(2, bits - 1));
        const max = Math.pow(2, bits - 1) - 1;

        if (isNaN(decimal)) {
            showInputError('complement-result', '整数を入力してください');
            return;
        }

        if (decimal < min || decimal > max) {
            showInputError('complement-result', `${bits}ビットの範囲（${min} ～ ${max}）で入力してください`);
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

    // 加減算
    calculate(reveal = false) {
        const a = readInteger('calc-a');
        const b = readInteger('calc-b');
        const op = document.getElementById('calc-op').value;

        if (isNaN(a) || isNaN(b)) {
            showInputError('calc-complement-result', '整数を入力してください');
            return;
        }

        const bits = 8;
        const min = -128;
        const max = 127;

        if (a < min || a > max || b < min || b > max) {
            showInputError('calc-complement-result', `8ビットの範囲（-128 ～ 127）で入力してください`);
            return;
        }

        const binaryA = this.decimalToComplement(a, bits);
        const binaryB = this.decimalToComplement(b, bits);

        const subtract = op === 'sub';
        const result = subtract ? a - b : a + b;
        const addend = subtract ? this.addOne(this.getOnesComplement(binaryB)) : binaryB;
        const sum = this.addBinary(binaryA, addend, bits);

        const overflow = result < min || result > max;
        const guess = document.getElementById('sum-guess').value.trim();
        const range = document.getElementById('overflow-guess').value;
        const ninth = document.getElementById('carry-guess').value;
        let hint = sumHint(guess, binaryA, addend, sum);
        if (!hint && range && (range === 'yes') !== overflow) {
            hint = '桁あふれを見直そう。10進数で計算した答えは、−128 〜 127 の範囲に入る？';
        }
        if (!hint && ninth && Number(ninth) !== sum.carry) {
            hint = `9桁目を見直そう。符号の桁で ${binaryA[0]} + ${addend[0]} に右からの繰り上がり ${sum.incoming[0]} を足すと、2 以上になる？`;
        }
        if (!this.check(hint, reveal, 'どこを直した？ 右からの繰り上がりと8ビットの範囲を区別して説明しよう。')) return;
        this.displayCalculationResult({ a, b, subtract, binaryA, binaryB, addend, sum, result, overflow });
    }

    // 2進数加算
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
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ1: 絶対値を2進数に変換</h4>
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

        const html = `
            <div class="text-center mb-6">
                <div class="text-3xl font-mono font-bold text-gray-900 dark:text-white mb-2">
                    ${decimal}₁₀ = ${binary}₂
                </div>
                <p class="text-gray-600 dark:text-gray-400">
                    ${bits}ビット2の補数表現
                </p>
            </div>
            ${stepsHtml}
        `;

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
                        最上位ビットが <strong>0</strong> なので0以上の数です。そのまま2進数として変換します。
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
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ1: 最上位ビットが1なので負の数</h4>
                        <p class="text-gray-700 dark:text-gray-300">2の補数から元の値を求めます。</p>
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
                        <h4 class="font-bold mb-2 text-gray-900 dark:text-white">ステップ4: 負の符号をつける</h4>
                        <div class="code-block">
${temp}₂ = ${positive}₁₀<br>
負の数なので → -${positive} = ${decimal}
                        </div>
                    </div>
                </div>
            `;
        }

        const html = `
            <div class="text-center mb-6">
                <div class="text-3xl font-mono font-bold text-gray-900 dark:text-white mb-2">
                    ${binary}₂ = ${decimal}₁₀
                </div>
                <p class="text-gray-600 dark:text-gray-400">
                    ${binary.length}ビット2の補数表現
                </p>
            </div>
            ${stepsHtml}
        `;

        document.getElementById('decimal-result').innerHTML = html;
    }

    // 計算結果表示
    displayCalculationResult({ a, b, subtract, binaryA, binaryB, addend, sum, result, overflow }) {
        const display = document.getElementById('calc-complement-result');
        const signed = this.complementToDecimal(sum.bits);
        const lowSeven = parseInt(sum.bits.slice(1), 2);
        const signWeight = sum.bits[0] === '1' ? -128 : 0;
        const operand = b < 0 ? `(${b})` : b;
        const negation = subtract ? `
            <p class="mb-2"><strong>引く数を反転して 1 を加える</strong><br>
                B の <code>${binaryB}</code> を反転すると <code>${this.getOnesComplement(binaryB)}</code>。
                1 を加えた下位8ビットは <code>${addend}</code> です。
                ${b === -128 ? '<span class="signed-term">−(−128)</span> は 128 となり、符号付き8ビットで表せないため、下位8ビットだけを加えます。' : ''}
            </p>` : '';

        display.innerHTML = `
            <div class="signed-summary">
                <div>数学上の計算結果<strong>${a} ${subtract ? '−' : '+'} ${operand} = ${result}</strong></div>
                <div>符号付き8ビットの値<strong id="signed-result">${signed}</strong></div>
            </div>
            <p class="alert ${overflow ? 'alert-error' : 'alert-success'}">
                <strong>桁あふれ・オーバーフロー${overflow ? 'あり' : 'なし'}</strong>　
                数学上の答え ${result} は、表せる範囲（-128 ～ 127）の${overflow ? '外' : '中'}です。
            </p>
            <div class="signed-work">
                <table class="signed-sum">
                    <caption>8ビットの筆算（右から左へ）</caption>
                    <tbody>
                        <tr class="carry-in"><th scope="row">右からの繰り上がり</th><td></td><td><code>${sum.incoming}</code></td></tr>
                        <tr><th scope="row">値 A</th><td></td><td><code>${binaryA}</code></td></tr>
                        <tr><th scope="row">${subtract ? '−B の下位8ビット' : '値 B'}</th><td>＋</td><td><code>${addend}</code></td></tr>
                        <tr><th scope="row">下位8ビット</th><td>＝</td><td><code>${sum.bits}</code></td></tr>
                    </tbody>
                </table>
                <div>
                    ${negation}
                    <p><strong>9桁目への繰り上がりは ${sum.carry}</strong><br>
                        符号の桁は ${binaryA[0]} + ${addend[0]} + ${sum.incoming[0]}（右から）= ${sum.carry * 2 + Number(sum.bits[0])}。
                        この桁に ${sum.bits[0]} を残し、9桁目は捨てます。</p>
                    <p class="mt-2"><strong>符号ビットの重みは −128</strong><br>
                        先頭が ${sum.bits[0]}、残り7ビットの値が ${lowSeven} なので、
                        <strong class="signed-term">${signWeight} + ${lowSeven} = ${signed}</strong> です。</p>
                </div>
            </div>`;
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
