// シフト演算の実装

class ShiftCalculator {
    constructor() {
        const numberInput = document.getElementById('shift-number');
        const shiftAmount = document.getElementById('shift-amount');
        const shiftType = document.getElementById('shift-type');

        const update = () => {
            const n = readInteger('shift-number');
            const k = readInteger('shift-amount');
            clearResult('shift-results');
            if (!(n >= 0 && n <= 255 && k >= 1 && k <= 7)) {
                showInputError('shift-results', '数値は0〜255、シフト量は1〜7の整数で入力してください。');
                return;
            }
            this.number = n;
            this.shiftAmount = k;
            this.shiftType = shiftType.value;
            this.calculate();
            document.getElementById('shift-results').classList.remove('hidden');
        };
        numberInput.addEventListener('input', update);
        shiftAmount.addEventListener('input', update);
        shiftType.addEventListener('change', update);
        update();

        // 保存した図もその図の幅と向きで追跡できるよう、選択は各表の中で完結させる。
        document.querySelector('[data-tab-content="experience"]').addEventListener('click', e => {
            const bit = e.target.closest('.shift-bits button');
            if (!bit) return;
            const table = bit.closest('table');
            const index = Number(bit.dataset.index);
            this.trace(table, bit.getAttribute('aria-pressed') === 'true' ? -1 : index);
        });
    }

    calculate() {
        const rawResult = this.shiftType === 'left'
            ? this.number << this.shiftAmount
            : this.number >> this.shiftAmount;

        // 8ビット範囲でマスク
        const result = rawResult & 0xFF;
        const overflow = this.shiftType === 'left' && rawResult !== result;

        this.displayResults(result, rawResult, overflow);
        this.displayBitVisualization(result);
    }

    displayResults(result, rawResult, overflow) {
        const left = this.shiftType === 'left';
        const factor = 2 ** this.shiftAmount;
        const operation = left ? '左' : '右';
        const math = left ? `${this.number} × ${factor} = ${rawResult}`
            : `${this.number} ÷ ${factor} = ${result} 余り ${this.number % factor}`;
        document.getElementById('step1-content').innerHTML =
            `移動前 <strong>${this.number}</strong><code>${NumberFormatter.toBinary(this.number, 8)}</code>`;
        document.getElementById('step4-content').innerHTML =
            `${operation}へ ${this.shiftAmount} 桁 <strong>${result}</strong><code>${NumberFormatter.toBinary(result, 8)}</code>`;
        document.getElementById('step2-content').innerHTML = `
            <p><strong>${math}</strong></p>
            ${overflow ? `<p class="lost-weight">8ビットで桁あふれ。下位8桁の値は <strong>${result}</strong> です。</p>` : ''}`;
    }

    displayBitVisualization(result) {
        const left = this.shiftType === 'left';
        const amount = this.shiftAmount;
        const before = NumberFormatter.toBinary(this.number, 8);
        const after = NumberFormatter.toBinary(result, 8);
        const offset = left ? -amount : amount;
        const lost = left ? before.slice(0, amount) : before.slice(-amount);
        const missing = i => i < 0 || i >= 8;
        const paths = [...before].map((bit, i) => {
            if (missing(i + offset)) return '';
            const x = 50 + 100 * i;
            const end = x + 100 * offset;
            return `<path data-from="${i}" class="line-${bit}"
                d="M${x} 0 C${x} 31 ${end} 41 ${end} 72 M${end-9} 62 L${end} 72 L${end+9} 62"/>`;
        });
        const discarded = parseInt(lost, 2);
        const why = left ? `外れた分は ${discarded} × 256 = ${discarded * 256}。` : `外れた部分は余りの ${discarded} です。`;
        document.getElementById('step3-content').innerHTML = `
            <table class="shift-bits" data-offset="${offset}">
                <thead><tr><th>位</th>${[...before].map((_,i)=>`<th scope="col">${2 ** (7-i)}</th>`).join('')}</tr></thead>
                <tbody>
                    <tr><th scope="row">前</th>${[...before].map((bit,i)=>`
                        <td class="${missing(i+offset) ? 'lost-bit' : ''}"><button type="button" data-index="${i}"
                            aria-label="${2 ** (7-i)}の位の ${bit} を追う" aria-pressed="false">${bit}</button></td>`).join('')}</tr>
                    <tr aria-hidden="true"><td></td><td colspan="8">
                        <svg viewBox="0 0 800 76" preserveAspectRatio="none">${paths.join('')}</svg>
                    </td></tr>
                    <tr><th scope="row">後</th>${[...after].map((bit,i)=>`<td class="${missing(i-offset) ? 'fill-bit' : ''}">${bit}</td>`).join('')}</tr>
                </tbody>
            </table>
            <p class="trace" aria-live="polite">「前」の数字を選ぶと、移動先を追えます。</p>
            <p class="shift-edges">${left ? '左' : '右'}端の <code class="lost-bit">${lost}</code> が外れ、${left ? '右' : '左'}端に
                <code class="fill-bit">${'0'.repeat(amount)}</code> が入ります。${why}</p>`;
    }

    trace(table, index) {
        const dest = index + Number(table.dataset.offset);
        const buttons = table.querySelectorAll('button');
        buttons.forEach((button,i) => button.setAttribute('aria-pressed', String(index === i)));
        table.querySelectorAll('[data-from]').forEach(path =>
            path.classList.toggle('traced', Number(path.dataset.from) === index));
        const after = table.rows[3].cells;
        Array.from(after).forEach((cell,i) => cell.classList.toggle('traced', index >= 0 && i > 0 && i === dest+1));
        const description = dest < 0 || dest > 7 ? '8ビットの枠から外れます。' : `${2 ** (7-dest)}の位へ移ります。`;
        table.nextElementSibling.textContent = index < 0 ? '「前」の数字を選ぶと、移動先を追えます。'
            : `${2 ** (7-index)}の位の ${buttons[index].textContent} は、${description}`;
    }
}

// 練習問題の管理
class ShiftQuizManager {
    constructor() {
        this.quizzes = [
            {
                id: 'q1',
                question: '6 を 3ビット左シフトした結果は？',
                answer: 48,
                explanation: '計算: 6 × 2³ = 6 × 8 = 48',
                hint: '左シフトは2の累乗倍になります'
            },
            {
                id: 'q2',
                question: '56 を 2ビット右シフトした結果は？',
                answer: 14,
                explanation: '計算: 56 ÷ 2² = 56 ÷ 4 = 14',
                hint: '右シフトは2の累乗で割ります'
            },
            {
                id: 'q3',
                question: '2進数 10110 を1ビット左シフトした結果は？（2進数で回答）',
                answer: '101100',
                explanation: '10進数: 22 → 44',
                hint: 'すべてのビットを左に1つ移動し、右側を0で埋めます'
            },
            {
                id: 'q4',
                question: '32 を 3ビット右シフトした結果は？',
                answer: 4,
                explanation: '計算: 32 ÷ 2³ = 32 ÷ 8 = 4',
                hint: '32 = 2⁵ なので、3ビット右シフトすると 2² = 4'
            },
            {
                id: 'q5',
                question: '15 を 2ビット左シフトした結果は？',
                answer: 60,
                explanation: '計算: 15 × 2² = 15 × 4 = 60',
                hint: '2ビット左シフトは4倍と同じです'
            }
        ];

        this.init();
    }

    init() {
        this.quizzes.forEach(quiz => {
            const checkBtn = document.getElementById(`check-${quiz.id}`);
            const hintBtn = document.getElementById(`hint-${quiz.id}`);

            if (checkBtn) {
                checkBtn.addEventListener('click', () => this.checkAnswer(quiz));
            }

            if (hintBtn) {
                hintBtn.addEventListener('click', () => this.showHint(quiz));
            }
        });
    }

    checkAnswer(quiz) {
        const answerInput = document.getElementById(`answer-${quiz.id}`);
        const resultDiv = document.getElementById(`result-${quiz.id}`);

        if (!answerInput || !resultDiv) return;

        const userAnswer = answerInput.value.trim();
        const isCorrect = typeof quiz.answer === 'number' ? readInteger(answerInput.id) === quiz.answer : userAnswer === quiz.answer;

        if (isCorrect) {
            resultDiv.innerHTML = `
                <div class="alert alert-success mt-3 animate-fadeIn">
                    <p class="font-semibold">正解！</p>
                    <p class="text-sm mt-1">${quiz.explanation}</p>
                </div>
            `;
            NotificationManager.show('正解です！', 'success');
            window.progressManager.markComplete('shift-quiz', quiz.id);
        } else {
            resultDiv.innerHTML = `
                <div class="alert alert-error mt-3 animate-fadeIn">
                    <p class="font-semibold">✗ 不正解</p>
                    <p class="text-sm mt-1">正解は ${quiz.answer} です</p>
                    <p class="text-sm mt-1">${quiz.explanation}</p>
                </div>
            `;
            NotificationManager.show('もう一度挑戦してみましょう', 'error');
        }
    }

    showHint(quiz) {
        const resultDiv = document.getElementById(`result-${quiz.id}`);
        if (!resultDiv) return;

        resultDiv.innerHTML = `
            <div class="alert alert-info mt-3 animate-fadeIn">
                <p class="font-semibold">ヒント</p>
                <p class="text-sm mt-1">${quiz.hint}</p>
            </div>
        `;
    }
}

// ページ読み込み時の初期化
document.addEventListener('DOMContentLoaded', () => {
    // シフト計算機の初期化
    if (document.getElementById('shift-number')) {
        window.shiftCalculator = new ShiftCalculator();
    }

    // クイズマネージャーの初期化
    if (document.getElementById('check-q1')) {
        window.shiftQuizManager = new ShiftQuizManager();
    }

    // タブマネージャーの初期化
    if (document.getElementById('shift-tabs')) {
        new TabManager('shift-tabs');
    }
});
