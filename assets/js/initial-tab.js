// 共通テーマが初期色を決める前に、旧版で明示的に選んだ色だけを引き継ぐ。
try {
    const key = 'dit-lab-theme';
    if (localStorage.getItem(key) === null) {
        const previous = localStorage.getItem('theme');
        if (previous === 'light' || previous === 'dark') localStorage.setItem(key, previous);
    }
} catch { /* 保存不可でも共通スクリプトでOSの配色を使える。 */ }

// 教材の読み込み中に選んだ最後のタブを、初期化時に開く。
{
    let selected;
    const remember = event => {
        const tab = event.target.closest('.lesson-tabs button[data-tab]');
        if (tab) selected = tab;
    };
    document.addEventListener('click', remember);
    document.addEventListener('DOMContentLoaded', () => {
        document.removeEventListener('click', remember);
        selected?.setAttribute('data-initial-tab', '');
    }, { once: true });
}
