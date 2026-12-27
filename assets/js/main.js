// 入力欄と結果は対にして扱い、値が変わった時点で前の答えを消す。
function showInputError(outputId, message) {
    const output = document.getElementById(outputId);
    output.classList.add('hidden');
    let note = document.getElementById(outputId + '-error');
    if (!note) {
        note = document.createElement('p');
        note.id = outputId + '-error';
        note.className = 'alert alert-error';
        note.setAttribute('role', 'alert');
        output.before(note);
    }
    note.textContent = message;
}

function clearResult(id) {
    document.getElementById(id + '-error')?.remove();
    document.getElementById(id).classList.add('hidden');
}

function readInteger(id) {
    const value = document.getElementById(id).valueAsNumber;
    return Number.isSafeInteger(value) ? value : NaN;
}

// 共通ユーティリティ関数

// ダークモード管理
class ThemeManager {
    constructor() {
        this.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        try { this.theme = localStorage.getItem('theme') || this.theme; } catch { /* 保存不可でも使える */ }
        this.init();
    }

    init() {
        if (this.theme === 'dark') {
            document.documentElement.classList.add('dark');
        }
        this.updateToggleButton();
    }

    toggle() {
        this.theme = this.theme === 'light' ? 'dark' : 'light';
        try { localStorage.setItem('theme', this.theme); } catch { /* このページ内で反映 */ }
        document.documentElement.classList.toggle('dark');
        this.updateToggleButton();
    }

    updateToggleButton() {
        const btn = document.getElementById('theme-toggle');
        if (btn) {
            btn.setAttribute('aria-label', this.theme === 'light' ? 'ダークモードへ' : 'ライトモードへ');
            btn.title = btn.getAttribute('aria-label');
            btn.innerHTML = this.theme === 'light'
                ? '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"></path></svg>'
                : '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>';
        }
    }
}

// タブ管理（改善版）
class TabManager {
    constructor() {
        this.init();
    }

    init() {
        // すべてのタブボタンを取得
        const tabButtons = document.querySelectorAll('[data-tab]');

        tabButtons.forEach(button => {
            button.setAttribute('aria-pressed', String(button.classList.contains('tab-button-active')));
            button.addEventListener('click', () => {
                const tabName = button.getAttribute('data-tab');

                // 同じグループのボタンを取得
                const parentContainer = button.closest('[id$="-tabs"], .tab-container, main');
                if (!parentContainer) return;

                const groupButtons = parentContainer.querySelectorAll('[data-tab]');
                const groupContents = parentContainer.querySelectorAll('[data-tab-content]');

                // すべてのボタンを非アクティブに
                groupButtons.forEach(btn => {
                    btn.classList.remove('tab-button-active');
                    btn.classList.add('tab-button-inactive');
                    btn.setAttribute('aria-pressed', 'false');
                });

                // クリックされたボタンをアクティブに
                button.classList.remove('tab-button-inactive');
                button.classList.add('tab-button-active');
                button.setAttribute('aria-pressed', 'true');

                // すべてのコンテンツを非表示に
                groupContents.forEach(content => {
                    if (content.getAttribute('data-tab-content') === tabName) {
                        content.classList.remove('hidden');
                        content.classList.add('animate-fadeIn');
                    } else {
                        content.classList.add('hidden');
                    }
                });
            });
        });
    }
}

// プログレス管理
class ProgressManager {
    constructor() {
        this.data = {};
        try {
            const saved = JSON.parse(localStorage.getItem('learning-progress'));
            if (saved && typeof saved === 'object' && !Array.isArray(saved)) this.data = saved;
        } catch { /* 保存データが読めない場合はこのページ内で記録する */ }
    }

    markComplete(section, item) {
        if (!Array.isArray(this.data[section])) {
            this.data[section] = [];
        }
        if (!this.data[section].includes(item)) {
            this.data[section].push(item);
            this.save();
        }
    }

    isComplete(section, item) {
        return this.data[section] && this.data[section].includes(item);
    }

    getProgress(section) {
        return this.data[section] ? this.data[section].length : 0;
    }

    save() {
        try { localStorage.setItem('learning-progress', JSON.stringify(this.data)); } catch { /* 保存不可 */ }
    }

    reset() {
        this.data = {};
        this.save();
    }
}

// 数値フォーマッター
const NumberFormatter = {
    toBinary: (num, bits = 8) => {
        return num.toString(2).padStart(bits, '0');
    },

    toDecimal: (binary) => {
        return parseInt(binary, 2);
    },

    toSuperscript: (num) => {
        const superscriptMap = {
            '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³',
            '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'
        };
        return String(num).split('').map(c => superscriptMap[c] || c).join('');
    },

    decimalToBinaryFraction: (decimal, precision = 23) => {
        if (decimal === 0) return "0.0";

        const integerPart = Math.floor(Math.abs(decimal));
        let fractionalPart = Math.abs(decimal) - integerPart;

        const binaryInt = integerPart === 0 ? "0" : integerPart.toString(2);

        let binaryFrac = "";
        let count = 0;
        while (fractionalPart > 0 && count < precision) {
            fractionalPart *= 2;
            if (fractionalPart >= 1) {
                binaryFrac += "1";
                fractionalPart -= 1;
            } else {
                binaryFrac += "0";
            }
            count++;
        }

        return `${binaryInt}.${binaryFrac}`;
    }
};

// 通知表示
class NotificationManager {
    static show(message, type = 'info', duration = 3000) {
        const container = document.getElementById('notification-container') || this.createContainer();

        const notification = document.createElement('div');
        const colors = {
            success: 'bg-green-500',
            error: 'bg-red-500',
            info: 'bg-blue-500',
            warning: 'bg-yellow-500'
        };

        notification.className = `${colors[type]} text-white px-6 py-3 rounded-lg shadow-lg transform transition-all duration-300 mb-2`;
        notification.textContent = message;
        notification.style.opacity = '0';
        notification.style.transform = 'translateY(-20px)';

        container.appendChild(notification);

        setTimeout(() => {
            notification.style.opacity = '1';
            notification.style.transform = 'translateY(0)';
        }, 10);

        setTimeout(() => {
            notification.style.opacity = '0';
            notification.style.transform = 'translateY(-20px)';
            setTimeout(() => notification.remove(), 300);
        }, duration);
    }

    static createContainer() {
        const container = document.createElement('div');
        container.id = 'notification-container';
        container.setAttribute('role', 'status');
        container.className = 'fixed top-4 right-4 z-50';
        document.body.appendChild(container);
        return container;
    }
}

// ページ読み込み時の初期化
document.addEventListener('DOMContentLoaded', () => {
    window.themeManager = new ThemeManager();
    window.progressManager = new ProgressManager();
    window.tabManager = new TabManager(); // タブマネージャーを自動初期化

    mountCalculationNotes();
    document.querySelectorAll('[data-output]').forEach(field => {
        field.addEventListener('input', () => clearResult(field.dataset.output));
        field.addEventListener('keydown', event => {
            if (event.key === 'Enter' && !event.isComposing && field.type !== 'radio' && field.type !== 'checkbox') {
                event.preventDefault();
                document.getElementById(field.dataset.submit).click();
            }
        });
    });
    document.querySelectorAll('[id*="answer-q"]').forEach(field => {
        const status = document.getElementById(field.id.replace('answer-', 'result-'));
        status.setAttribute('aria-live', 'polite');
        field.addEventListener('input', () => status.replaceChildren());
        field.addEventListener('keydown', event => {
            if (event.key === 'Enter' && !event.isComposing) {
                document.getElementById(field.id.replace('answer-', 'check-')).click();
            }
        });
    });
    // テーマ切り替えボタンのイベント
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            window.themeManager.toggle();
        });
    }

    // スムーズスクロール
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
});

// エクスポート（グローバルスコープで使用可能にする）
window.ThemeManager = ThemeManager;
window.ProgressManager = ProgressManager;
window.TabManager = TabManager;
window.NumberFormatter = NumberFormatter;
window.NotificationManager = NotificationManager;

// Keep a worked example on screen while trying another set of inputs.
function mountCalculationNotes() {
    const ids = new Set(Array.from(document.querySelectorAll('[data-output]'), field => field.dataset.output));
    if (document.getElementById('shift-results')) ids.add('shift-results');
    for (const id of ids) {
        const result = document.getElementById(id);
        if (!result) continue;
        const tools = document.createElement('div');
        const keep = document.createElement('button');
        keep.className = 'btn-secondary';
        keep.type = 'button';
        keep.textContent = 'この計算を残して比べる';
        const memo = document.createElement('details');
        memo.hidden = true;
        const label = document.createElement('summary');
        label.style.cursor = 'pointer';
        const value = document.createElement('div');
        value.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;max-height:18rem;overflow:auto;padding:.6em 0';
        const clear = document.createElement('button');
        clear.className = 'btn-secondary';
        clear.type = 'button';
        clear.textContent = '残した計算を消す';
        memo.append(label, value, clear);
        tools.append(keep, memo);
        tools.style.marginBlock = '1rem';
        result.after(tools);
        const sync = () => {
            keep.hidden = result.classList.contains('hidden') || result.hidden || !result.textContent.trim();
            keep.style.display = keep.hidden ? 'none' : '';
            tools.hidden = keep.hidden && memo.hidden;
        };
        keep.addEventListener('click', () => {
            if (!result.getClientRects().length) return;
            const fields = id === 'shift-results'
                ? [document.getElementById('shift-number'),document.getElementById('shift-type'),document.getElementById('shift-amount')]
                : [...document.querySelectorAll('[data-output="'+id+'"]')];
            const inputs = fields.filter(el=>!['radio','checkbox'].includes(el.type)||el.checked)
                .map(el=>(el.labels?.[0]?.innerText.trim()||el.getAttribute('aria-label')||'入力')+'　'+
                    (el.selectedOptions?.[0]?.textContent||el.value));
            label.textContent = '残した計算　'+inputs.join(' ／ ');
            value.textContent = result.innerText.trim();
            memo.hidden = false;
            memo.open = true;
            keep.textContent = '今回の計算に入れ替える';
        });
        clear.onclick = () => {
            memo.hidden = true;
            label.textContent = value.textContent = '';
            keep.textContent = 'この計算を残して比べる';
            sync();
        };
        new MutationObserver(sync).observe(result,{attributes:true,attributeFilter:['class','hidden'],childList:true,subtree:true});
        sync();
    }
}
