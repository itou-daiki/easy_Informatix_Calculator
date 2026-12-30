// 余りの先頭が一の位。0でも一度割って、必ず一桁を表示する。
function divisionSteps(value, base) {
    const steps = [];
    do {
        const quotient = Math.floor(value / base);
        const remainder = value % base;
        steps.push({ dividend: value, quotient, remainder, digit: remainder.toString(base).toUpperCase() });
        value = quotient;
    } while (value);
    return steps;
}

function digitHint(guess, expected, base, steps) {
    if (!guess || guess === expected) return '';
    const allowed = '0123456789ABCDEF'.slice(0, base);
    if (guess.length > 64 || ![...guess].every(d => allowed.includes(d))) {
        return `${base}進数の予想には半角の ${allowed} を64桁以内で使おう。`;
    }
    if (guess.replace(/^0+(?=.)/, '') === expected) return '';
    const reversed = guess === [...expected].reverse().join('');
    for (let i = 0; i < expected.length; i++) {
        if ((guess.at(-1 - i) || '0') === expected.at(-1 - i)) continue;
        const place = `右から${i + 1}桁目（${base ** i}の位）`;
        const step = steps[i];
        const question = base === 10 ? '各桁の重みを掛けて、足し直そう。'
            : `${step.dividend} ÷ ${base} の余りは？${reversed ? ' 最初の余りは右端に書こう。' : ''}`;
        return `${place}を見直そう。${question}`;
    }
    const position = guess.replace(/^0+/, '').length;
    return `右から${position}桁目を見直そう。${base === 10 ? '重みの合計を超えていないかな？' : '商が 0 になったら割り算は終わりです。'}`;
}

function placeTable(digits, base, decimal, previous = null) {
    const width = Math.max(digits.length, previous?.digits.length || 0);
    // 一の位から2進数は8桁、それ以外は4桁ずつ区切る。大きな重みは表を指数表記にし、下の検算式で展開する。
    const groups = [];
    const groupSize = base === 2 ? 8 : 4;
    const weight = i => BigInt(base) ** BigInt(i);
    for (let high = width - 1; high >= 0;) {
        const low = Math.floor(high / groupSize) * groupSize;
        const powers = Array.from({ length: high - low + 1 }, (_, i) => high - i);
        const cells = fn => powers.map(i => `<td>${fn(i)}</td>`).join('');
        const row = (label, number, attribute = '') => `<tr ${attribute}><th scope="row">${label}</th>
            ${cells(i => number.at(-1 - i) ?? '–')}</tr>`;
        const compact = weight(high) > 255n;
        const heading = width <= groupSize ? `${base}進数の各桁と重み`
            : `${base}進数　右から${high + 1}〜${low + 1}桁目`;
        groups.push(`<table class="place-table">
            <caption>${heading}</caption>
            <tbody>
                <tr><th scope="row">${compact ? '重み' : '桁'}</th>${cells(i => `${base}<sup>${i}</sup>`)}</tr>
                ${compact ? '' : `<tr><th scope="row">重み</th>${cells(weight)}</tr>`}
                ${previous ? row('前', previous.digits, 'data-comparison') : ''}
                ${row(previous ? '今回' : '値', digits)}
            </tbody>
        </table>`);
        high = low - 1;
    }
    const terms = [...digits].map((digit, i) => `${parseInt(digit, base)}×${weight(digits.length - 1 - i)}`);
    const check = `<p class="place-check">${terms.join(' + ')} = <strong>${decimal}</strong></p>`;
    return `<div class="overflow-x-auto places">${groups.join('')}</div>` +
        (width > 8 ? `<details class="place-proof"><summary>各桁の重みを足して検算</summary>${check}</details>` : check);
}

function groupDigits(digits, base) {
    if (base !== 2 || digits.length <= 8) return digits;
    const [whole, tail] = digits.split('.');
    const left = whole.replace(/([01])(?=(?:[01]{4})+$)/g, '<span>$1</span><wbr>');
    return left + (tail ? '.' + tail.replace(/(.{4})(?=.)/g, '<span>$1</span><wbr>') : '');
}

function divisionTable(steps, base) {
    const rows = steps.map(({ dividend, quotient, remainder, digit }, i) => `
        <tr><td>${dividend} ÷ ${base} = ${quotient}</td>
            <td>${remainder > 9 ? remainder + ' → ' : ''}<strong class="division-digit">${digit}</strong></td>
            <td>${base ** i}の位</td></tr>`).join('');
    return `<table class="division-table">
        <caption>余りは下から上へ読む ↑</caption>
        <thead><tr><th>割り算</th><th>余り</th><th>書く位置</th></tr></thead>
        <tbody>${rows}</tbody>
    </table>
    <p>最初の余りは右端の一の位。次の余りはその左に書きます。</p>`;
}

function carryReason(previous, digits, base, decimal) {
    if (!previous || decimal !== Number(previous.decimal) + 1) return '';
    let count = 0;
    while (parseInt(previous.digits.at(-1 - count), base) === base - 1) count++;
    if (!count) return '<p data-comparison>1 を足すと一の位だけが変わります。</p>';
    const explanation = digits.length > previous.digits.length
        ? `${previous.decimal} + 1 は ${decimal}の位に 1 が繰り上がり、${digits.length}桁が必要です。下位${count}桁だけを残すと <code>${digits.slice(1)}</code> です。`
        : `${previous.decimal} に 1 を足すと、右から${count}桁がすべて 0 になり、${base ** count}の位に 1 が繰り上がります。`;
    return `<p class="carry-reason" data-comparison>${explanation}</p>`;
}

// 小数は整数の割り算とは逆に、掛け算で出た整数部を左から書く。
function fractionWork({ n, d, sign }, base) {
    let rest = n % d;
    const whole = (n / d).toString(base).toUpperCase();
    const finite = terminates(n, d, base);
    const steps = [];
    const seen = new Map();
    let repeat;
    let tail = '';
    while (rest && (finite || tail.length < 12)) {
        if (seen.has(rest) && repeat === undefined) repeat = seen.get(rest);
        seen.set(rest, steps.length);
        const product = rest * BigInt(base);
        const digit = (product / d).toString(base).toUpperCase();
        tail += digit;
        if (repeat === undefined) steps.push({ rest, product, digit });
        rest = product % d;
    }
    const digits = (sign ? '-' : '') + whole + (tail ? '.' + tail : '');
    return { digits, whole, tail, finite, steps, repeat };
}

function fractionHint(guess, work, base, d) {
    if (!guess) return '';
    const trial = readRatio(guess, base);
    if (!trial) return `${base}進数で、小数点には半角の「.」を使おう。`;
    const [integer, tail = ''] = guess.replace(/^[+-]/, '').split('.');
    if (trial.sign !== Number(work.digits.startsWith('-')) ||
        (integer || '0').replace(/^0+(?=.)/, '') !== work.whole) return '符号と小数点より左の桁を見直そう。';
    for (let i = 0; i < Math.max(tail.length, work.tail.length); i++) {
        if ((tail[i] || '0') === (work.tail[i] || '0')) continue;
        const row = work.steps[i];
        if (row) return `小数第${i + 1}位を見直そう。${decimalDigits(row.rest, d)} × ${base} の整数部分は？`;
        return work.finite ? `小数第${i + 1}位の前で余りは 0 になります。`
            : `小数第${i + 1}位を見直そう。循環する小数は第12位まで予想しよう。`;
    }
    if (!work.finite && tail.length !== 12) return '循環する小数は、丸めずに小数第12位まで書こう。';
    return '';
}

function fractionTable(work, base, d) {
    if (!work.tail) return '<p>小数部分は 0 です。</p>';
    const rows = work.steps.map(({ rest, product, digit }, i) => `<tr><th scope="row">${i + 1}</th>
        <td>${decimalDigits(rest, d)} × ${base} = ${decimalDigits(product, d)}</td>
        <td class="fraction-digit">${digit}</td></tr>`).join('');
    const reason = work.finite ? '小数部分が 0 になったので、ここで終わります。'
        : (work.repeat === undefined ? '約分しても分母に基数に含まれない素因数が残るため、循環します。'
            : `小数部分が ${decimalDigits(work.steps[work.repeat].rest, d)} に戻るので、第${work.repeat + 1}位から「${work.steps.slice(work.repeat).map(s => s.digit).join('')}」が循環します。`)
            + ' 表示は小数第12位で打ち切りました。';
    return `<table class="fraction-table"><caption>小数部は上から下へ読む ↓</caption>
        <thead><tr><th>桁</th><th>小数部分に基数を掛ける</th><th>書く数</th></tr></thead>
        <tbody>${rows}</tbody></table><p>${reason}</p>`;
}

class BaseConverter {
    constructor() {
        const button = document.getElementById('convert-base-btn');
        this.guess = document.getElementById('base-guess');
        this.output = document.getElementById('conversion-result');
        this.check = setupPrediction(this.output.id, 'base-feedback', button, () => this.convert(true));
        button.addEventListener('click', () => this.convert());
        const field = document.getElementById('input-value');
        const from = document.getElementById('from-base');
        const guide = document.querySelector('.trial-guide');
        const initial = guide.textContent;
        const updateGuide = () => {
            const example = from.value === '10' ? '15、0.625' : '11、0.101';
            field.placeholder = `例 ${example}`;
            guide.textContent = field.value.includes('.')
                ? '小数部はどこで終わる？ 循環するときは小数第12位まで、丸めずに予想しよう。'
                : field.value === '15' && from.value === '10' && document.getElementById('to-base').value === '2'
                    ? initial : '基数を変えると、同じ値をどの桁で表せる？';
        };
        updateGuide();
        field.addEventListener('input', updateGuide);
        from.addEventListener('input', updateGuide);
        document.getElementById('to-base').addEventListener('input', event => {
            this.guess.placeholder = event.target.value + '進数で入力';
            updateGuide();
        });
        this.output.addEventListener('noteschange', event => {
            this.previous = event.detail;
            if (!this.output.classList.contains('hidden')) this.displayTarget();
        });
        this.initQuiz();
    }

    convert(reveal = false) {
        const input = document.getElementById('input-value').value.trim().toUpperCase();
        const from = Number(document.getElementById('from-base').value);
        const to = Number(document.getElementById('to-base').value);
        if (input.includes('.') || /^[+-]/.test(input)) {
            this.convertFraction(input, from, to, reveal);
            return;
        }
        const allowed = '0123456789ABCDEF'.slice(0, from);
        if (!input || ![...input].every(digit => allowed.includes(digit))) {
            showInputError(this.output.id, `${from}進数は半角の ${allowed} を使ってください。`);
            return;
        }
        const decimal = parseInt(input, from);
        if (!Number.isSafeInteger(decimal) || input.length > 64) {
            showInputError(this.output.id, '64桁以内で、10進数で 0 〜 9,007,199,254,740,991 の値を入力してください。');
            return;
        }

        const digits = decimal.toString(to).toUpperCase();
        const guess = this.guess.value.trim().toUpperCase();
        const hint = digitHint(guess, digits, to, divisionSteps(decimal, to));
        const explain = to === 10 ? 'どの桁の重みを使って直したか説明しよう。'
            : 'どの桁を直した？ その桁の割り算と余りを使って説明しよう。';
        if (!this.check(hint, reveal, explain)) return;
        Object.assign(this.output.dataset, { decimal, digits, to, kind: 'integer' });
        document.getElementById('final-base-result').innerHTML = `${groupDigits(input, from)}<sub>${from}</sub> = ${groupDigits(digits, to)}<sub>${to}</sub>`;
        document.getElementById('step1-base').innerHTML = from === 10 ? '' : placeTable(input, from, decimal);
        this.displayTarget();
        this.output.classList.remove('hidden');
    }

    convertFraction(input, from, to, reveal) {
        const ratio = readRatio(input, from);
        if (!ratio || input.replace(/[.+-]/g, '').length > 64 || ratio.n > 9007199254740991n * ratio.d) {
            showInputError(this.output.id, `${from}進数で64桁以内、小数点は半角の「.」を1つまで使えます。絶対値は10進数で9,007,199,254,740,991までです。`);
            return;
        }
        const { n, d, sign } = ratio;
        const work = fractionWork(ratio, to);
        const guess = this.guess.value.trim().toUpperCase();
        if (!this.check(fractionHint(guess, work, to, d), reveal, '小数部のどの掛け算を見直したか説明しよう。')) return;
        Object.assign(this.output.dataset, { kind: 'fraction', digits: work.digits, to, decimal: '' });
        document.getElementById('final-base-result').innerHTML =
            `${groupDigits(input, from)}<sub>${from}</sub> ${work.finite ? '=' : '≈'} ${groupDigits(work.digits, to)}${work.finite ? '' : '…'}<sub>${to}</sub>`;
        const whole = Number(n / d);
        const tail = input.split('.')[1] || '';
        const terms = [...tail].flatMap((v, i) => v === '0' ? [] : [`${parseInt(v, from)}/${BigInt(from) ** BigInt(i + 1)}`]);
        const parts = sign ? '<p>絶対値を変換し、最後に負の符号を付けます。</p>' : '';
        const check = from !== 10 && terms.length ? `<p class="place-check">${[whole, ...terms].join(' + ')} = ${decimalDigits(n, d)}（10進数）</p>` : '';
        document.getElementById('step1-base').innerHTML = parts + check;
        document.getElementById('step2-base').innerHTML =
            (whole && to !== 10 ? divisionTable(divisionSteps(whole, to), to) : '') +
            fractionTable(work, to, d);
        this.output.classList.remove('hidden');
    }

    displayTarget() {
        if (this.output.dataset.kind === 'fraction') return;
        const { digits, to, decimal } = this.output.dataset;
        const base = Number(to);
        const previous = this.previous?.kind === 'integer' && this.previous.to === to && this.previous.decimal !== decimal ? this.previous : null;
        const target = document.getElementById('step2-base');
        if (base === 10) {
            target.innerHTML = '';
            return;
        }
        target.innerHTML = `<div class="integer-work">
            <div>${carryReason(previous, digits, base, Number(decimal))}${placeTable(digits, base, decimal, previous)}</div>
            <div>${divisionTable(divisionSteps(Number(decimal), base), base)}</div></div>`;
    }

    // 練習問題の初期化
    initQuiz() {
        // 問題1: 1101₂ → 10進数 = 13
        const checkQ1 = document.getElementById('check-q1');
        if (checkQ1) {
            checkQ1.addEventListener('click', () => {
                const answer = readInteger('answer-q1');
                const correct = 13;
                this.showQuizResult('result-q1', answer, correct,
                    '計算過程: 1×2³ + 1×2² + 0×2¹ + 1×2⁰ = 8 + 4 + 0 + 1 = 13');
            });
        }

        // 問題2: 15₁₀ → 2進数 = 1111
        const checkQ2 = document.getElementById('check-q2');
        if (checkQ2) {
            checkQ2.addEventListener('click', () => {
                const answer = document.getElementById('answer-q2').value.trim();
                const correct = '1111';
                this.showQuizResult('result-q2', answer, correct,
                    '計算過程: 15÷2=7余り1, 7÷2=3余り1, 3÷2=1余り1, 1÷2=0余り1 → 1111');
            });
        }

        // 問題3: 1A₁₆ → 10進数 = 26
        const checkQ3 = document.getElementById('check-q3');
        if (checkQ3) {
            checkQ3.addEventListener('click', () => {
                const answer = readInteger('answer-q3');
                const correct = 26;
                this.showQuizResult('result-q3', answer, correct,
                    '計算過程: 1×16¹ + A×16⁰ = 1×16 + 10×1 = 16 + 10 = 26');
            });
        }
    }

    showQuizResult(elementId, answer, correct, explanation) {
        let hint = '';
        if (elementId === 'result-q2') {
            hint = answer ? digitHint(answer, correct, 2, divisionSteps(15, 2)) : '半角の0と1で書こう。';
        } else if (answer !== correct) {
            hint = elementId === 'result-q1'
                ? '右から 1、2、4、8 の位です。1 がある位の重みだけを足そう。'
                : '16の位と一の位に分けよう。A は10進数のいくつ？';
        }
        showWorkedQuiz(elementId, correct, explanation, hint);
    }
}

// 初期化
document.addEventListener('DOMContentLoaded', () => {
    new BaseConverter();
});
