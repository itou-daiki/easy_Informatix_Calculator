// 単位の倍率はすべて bit 基準。演算と選択肢で同じ定義を使う。
const sizeUnits = {
    bit: ['bit', 1n], byte: ['Byte', 8n],
    kb: ['KiB', 8n * 1024n], mb: ['MiB', 8n * 1024n ** 2n],
    gb: ['GiB', 8n * 1024n ** 3n], tb: ['TiB', 8n * 1024n ** 4n],
    'si-kb': ['kB', 8000n], 'si-mb': ['MB', 8000000n],
    'si-gb': ['GB', 8000000000n], 'si-tb': ['TB', 8000000000000n]
};

function sizeIn(n, d, unit) {
    const [label, multiplier] = sizeUnits[unit];
    return decimalDigits(n, d * multiplier, true) + ' ' + label;
}

function convertSize(input, from, to) {
    const ratio = readRatio(input, 10, true);
    if (!ratio || ratio.sign || input.length > 100 || ratio.n > 10n ** 100n || ratio.d > 10n ** 100n) return null;
    const bits = ratio.n * sizeUnits[from][1];
    return {
        source: sizeIn(bits, ratio.d, from),
        bits: sizeIn(bits, ratio.d, 'bit'),
        result: sizeIn(bits, ratio.d, to)
    };
}

// 秒数を先に浮動小数点にすると、0.29 × 100 のような境界で整数の判定を誤る。
function timedCount(input, rate) {
    const ratio = readRatio(input, 10, true);
    if (!ratio || ratio.sign || !ratio.n) return null;
    const total = BigInt(rate) * ratio.n;
    return {
        duration: decimalDigits(ratio.n, ratio.d),
        count: total % ratio.d === 0n ? total / ratio.d : null,
        display: decimalDigits(total, ratio.d, true)
    };
}

class DataSizeCalculator {
    constructor() {
        for (const id of ['from-unit', 'to-unit']) {
            const select = document.getElementById(id);
            for (const [key, [name]] of Object.entries(sizeUnits)) {
                const selected = key === (id === 'from-unit' ? 'byte' : 'mb');
                const step = key.startsWith('si-') ? '（1000倍ずつ）' : '（1024倍ずつ）';
                select.add(new Option(name + (['bit','byte'].includes(key) ? '' : step), key, selected, selected));
            }
        }
        for (const kind of ['image', 'audio', 'video']) {
            this.setupComparison(document.getElementById(kind + '-result'));
        }
        this.init();
    }

    init() {
        const exercises = [
            [8, '1 Byte は 8 bit です。'],
            [6, '4 × 2 × 6 = 48 bit、48 ÷ 8 = 6 Byte です。'],
            [32000, '8,000 × 16 × 1 × 2 ÷ 8 = 32,000 Byte です。']
        ];
        exercises.forEach(([answer, solution], i) => {
            document.getElementById('check-q' + (i + 1)).addEventListener('click', () => {
                const value = readInteger('answer-q' + (i + 1));
                const correct = value === answer;
                const feedback = document.createElement('p');
                feedback.className = correct ? 'alert alert-success' : 'alert alert-warning';
                feedback.textContent = Number.isNaN(value) ? '整数を入力してください。'
                    : (correct ? '正解です。' : 'もう一度確かめてください。') + solution;
                document.getElementById('result-q' + (i + 1)).replaceChildren(feedback);
            });
        });

        // 単位変換
        const convertBtn = document.getElementById('convert-unit-btn');
        if (convertBtn) {
            convertBtn.addEventListener('click', () => this.convertUnit());
        }

        // 画像計算
        const calcImageBtn = document.getElementById('calc-image-btn');
        if (calcImageBtn) {
            calcImageBtn.addEventListener('click', () => this.calculateImage());
        }

        // 音声計算
        const calcAudioBtn = document.getElementById('calc-audio-btn');
        if (calcAudioBtn) {
            calcAudioBtn.addEventListener('click', () => this.calculateAudio());
        }

        // 動画計算
        const calcVideoBtn = document.getElementById('calc-video-btn');
        if (calcVideoBtn) {
            calcVideoBtn.addEventListener('click', () => this.calculateVideo());
        }
    }

    convertUnit() {
        const input = document.getElementById('unit-value').value.trim();
        const from = document.getElementById('from-unit').value;
        const to = document.getElementById('to-unit').value;
        const work = convertSize(input, from, to);
        if (!work) {
            showInputError('unit-result', '0以上の数を入力してください。桁数や指数が大きすぎないか確かめましょう。');
            return;
        }
        const [fromName, sourceFactor] = sizeUnits[from];
        const [toName, resultFactor] = sizeUnits[to];
        document.getElementById('unit-result-display').textContent = work.source + ' = ' + work.result;
        document.getElementById('unit-calculation').innerHTML = `
            <div class="code-block">
                ${from === 'bit' ? '' : `1 ${fromName} = ${sourceFactor.toLocaleString('ja-JP')} bit<br>
                    ${work.source} × ${sourceFactor.toLocaleString('ja-JP')} bit/${fromName} = ${work.bits}<br>`}
                ${to === 'bit' ? (from === 'bit' ? '同じ単位なので、値は変わりません。' : '') :
                    `1 ${toName} = ${resultFactor.toLocaleString('ja-JP')} bit<br>
                    ${work.bits} ÷ ${resultFactor.toLocaleString('ja-JP')} bit/${toName} = ${work.result}`}
            </div>`;
        document.getElementById('unit-result').classList.remove('hidden');
    }

    setupComparison(result) {
        // グラフは保存する途中式の外。どちらの入力を変えても大きい方を基準に描き直す。
        const chart = document.createElement('div');
        chart.className = 'size-compare';
        chart.setAttribute('aria-live', 'polite');
        result.closest('.work-pair').before(chart);
        let saved;
        const draw = () => {
            chart.replaceChildren();
            if (!saved || result.classList.contains('hidden')) return;
            const now = BigInt(result.dataset.bits);
            const max = Number(now > saved ? now : saved);
            const row = (label, value) => `<div>${label}
                <meter aria-label="${label}のデータ量（bit）" min="0" max="${max}" value="${Number(value)}"></meter>
                <strong>${sizeIn(value, 1n, 'byte')}</strong></div>`;
            chart.innerHTML = row('今回', now) + row('保存', saved);
        };
        result.addEventListener('noteschange', event => {
            saved = event.detail ? BigInt(event.detail.bits) : null;
            draw();
        });
        new MutationObserver(draw).observe(result, {attributes: true, attributeFilter: ['class', 'data-bits']});
    }

    displayMedia(kind, bits, formula, caption) {
        const keys = ['bit', 'byte', 'kb', 'mb', 'gb', 'tb'];
        const show = key => sizeIn(bits, 1n, key);
        const main = keys.filter(key => bits >= sizeUnits[key][1]).at(-1);
        document.getElementById(kind + '-formula').innerHTML = `<div class="code-block">${formula}</div>`;
        document.getElementById(kind + '-result-display').innerHTML = `
            <div class="base-box">${show('byte')}</div>
            <p class="media-total">${show('bit')}${['bit','byte'].includes(main) ? '' : ' = ' + show(main)}</p>
            <p>${caption}</p>
            <details class="unit-list"><summary>別の単位で確かめる</summary>
            ${keys.slice(2).map(k => `<p>${show(k)}</p>`).join('')}</details>`;
        const output = document.getElementById(kind + '-result');
        output.dataset.bits = String(bits);
        output.classList.remove('hidden');
    }

    calculateImage() {
        const width = readInteger('image-width');
        const height = readInteger('image-height');
        const depth = Number(document.getElementById('image-depth').value);
        if (!(width > 0 && height > 0)) {
            showInputError('image-result', '幅と高さを1以上の整数で入力してください。');
            return;
        }
        const pixels = BigInt(width) * BigInt(height);
        const bits = pixels * BigInt(depth);
        this.displayMedia('image', bits, `
            横 × 縦 × 1画素のビット数<br>
            ${width} × ${height} × ${depth} = ${sizeIn(bits, 1n, 'bit')}<br>
            ${bits.toLocaleString('ja-JP')} ÷ 8 = ${sizeIn(bits, 1n, 'byte')}`,
            `${pixels.toLocaleString('ja-JP')} 画素、1画素 ${depth} bit。圧縮やファイルの付加情報は含みません。`);
    }

    duration(kind, rate, unit) {
        const input = document.getElementById(kind + '-duration').value.trim();
        const work = timedCount(input, rate);
        if (!work || input.length > 64 || work.duration.length > 64) {
            showInputError(kind + '-result', '時間は0より大きい秒数で入力してください（64桁以内）。');
            return null;
        }
        if (work.count === null) {
            showInputError(kind + '-result', `${rate.toLocaleString('ja-JP')} × ${work.duration} = ${work.display}。${unit}が整数になる秒数を入力してください。`);
            return null;
        }
        return work;
    }

    calculateAudio() {
        const rate = Number(document.getElementById('audio-rate').value);
        const depth = Number(document.getElementById('audio-depth').value);
        const channels = Number(document.getElementById('audio-channels').value);
        const time = this.duration('audio', rate, '標本数');
        if (!time) return;
        const sampleBits = BigInt(depth * channels);
        const bits = time.count * sampleBits;
        const perSecond = BigInt(rate) * sampleBits;
        const durationStep = time.duration === '1' ? '' : `<strong>${time.duration}秒分</strong>　${perSecond.toLocaleString('ja-JP')} × ${time.duration} = ${sizeIn(bits, 1n, 'bit')}<br>`;
        this.displayMedia('audio', bits, `
            <strong>1秒分</strong>　標本化周波数 × 量子化ビット数 × チャンネル数<br>
            ${rate.toLocaleString('ja-JP')} × ${depth} × ${channels} = ${sizeIn(perSecond, 1n, 'bit')}<br>
            ${durationStep}${bits.toLocaleString('ja-JP')} ÷ 8 = ${sizeIn(bits, 1n, 'byte')}`,
            `${rate / 1000} kHz（${rate.toLocaleString('ja-JP')} Hz）、${depth} bit、${channels} ch。1チャンネルあたり ${time.display} 標本。`);
    }

    calculateVideo() {
        const [width, height] = document.getElementById('video-resolution').value.split(',').map(Number);
        const depth = Number(document.getElementById('video-depth').value);
        const fps = Number(document.getElementById('video-fps').value);
        const sound = document.getElementById('video-audio').checked;
        const time = this.duration('video', fps, 'フレーム数');
        if (!time) return;
        const frame = BigInt(width * height * depth);
        const video = frame * time.count;
        const samples = sound && this.duration('video', 44100, '音声の標本数');
        if (sound && !samples) return;
        const audio = samples ? samples.count * 16n * 2n : 0n;
        const bits = video + audio;
        this.displayMedia('video', bits, `
            <strong>映像</strong>　${width} × ${height} × ${depth} = ${sizeIn(frame, 1n, 'bit')}（1枚）<br>
            ${fps} fps × ${time.duration} 秒 = ${time.display} 枚<br>
            ${frame.toLocaleString('ja-JP')} × ${time.display} = ${sizeIn(video, 1n, 'bit')}<br>
            ${sound ? `<strong>音声</strong>　44,100 × 16 × 2 × ${time.duration} = ${sizeIn(audio, 1n, 'bit')}<br>
                <strong>合計</strong>　${video.toLocaleString('ja-JP')} + ${audio.toLocaleString('ja-JP')} = ${sizeIn(bits, 1n, 'bit')}<br>` : ''}
            ${bits.toLocaleString('ja-JP')} ÷ 8 = ${sizeIn(bits, 1n, 'byte')}`,
            `${fps} fps、${time.duration} 秒、音声${sound ? 'あり（44.1 kHz、16 bit、2 ch）' : 'なし'}。`);
    }
}

// 初期化
document.addEventListener('DOMContentLoaded', () => {
    new DataSizeCalculator();
});
