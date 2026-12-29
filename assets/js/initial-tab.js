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
