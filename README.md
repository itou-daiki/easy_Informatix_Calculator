# easy Informatix Calculator

> 情報Ⅰの基礎を、見て・触れて・理解する学習ツール

## 📖 概要

高校「情報Ⅰ」で学ぶコンピュータの数値表現・データ処理の基礎を、インタラクティブに学べるWebアプリケーションです。各テーマごとに「わかりやすい解説」「実際に試せるツール」「理解を確認する練習問題」の3本立てで学習をサポートします。

## 🎯 学習モジュール

| モジュール | 内容 |
|-----------|------|
| **基数変換** | 2進数・8進数・10進数・16進数の相互変換 |
| **データ量** | 画像・音声・動画のデータ量計算、単位変換 |
| **論理演算** | AND, OR, NOT, XOR, NAND, NOR |
| **シフト演算** | 左シフト・右シフトのビット操作と数学的効果 |
| **2の補数** | 負数表現、補数による加減算 |
| **浮動小数点数** | IEEE 754形式（16/32/64bit）の構造と変換 |

## ✨ 特徴

- 📊 **ステップバイステップの可視化** — 計算過程を一つずつ丁寧に表示
- 🎮 **インタラクティブなツール** — 実際に値を入力して結果を確認
- 📝 **練習問題** — ヒント付きの問題で理解度をチェック
- 🌙 **ダークモード対応** — 目に優しい配色を選択可能
- 📱 **レスポンシブデザイン** — PC・タブレット・スマートフォンに対応

## 🚀 使い方

### ローカルで確認
```bash
cd easy_Informatix_Calculator
python3 -m http.server 8000
# ブラウザで http://localhost:8000 を開く
```

### 推奨学習順序
1. 基数変換 → 2. データ量 → 3. 論理演算 → 4. シフト演算 → 5. 2の補数 → 6. 浮動小数点数

## 🛠 技術スタック

- HTML5 / Vanilla JavaScript
- ローカルCSS（CDN不要）
- ビルド不要の静的サイト

## 📁 プロジェクト構成

```
├── index.html              # ホームページ
├── base-conversion.html    # 基数変換
├── data-size.html          # データ量
├── logical-operations.html # 論理演算
├── shift-operation.html    # シフト演算
├── complement.html         # 2の補数
├── floating-point.html     # 浮動小数点数
├── assets/
│   ├── css/custom.css      # カスタムスタイル
│   └── js/                 # 各モジュールのロジック
└── README.md
```

## 📄 ライセンス

© 2022-2025 Dit-Lab.(Daiki Ito). All Rights Reserved.

## 授業で試す三つの比較

| 使う場面 | 操作 | 生徒に尋ねること |
|---|---|---|
| 初めて2進数を使うとき | 「基数変換体験」で 15 を変換して「この計算を残して比べる」を押す。16 を入力し、2進数での予想を書いて変換する。 | 最初の余りはどこに書く？ 15 に 1 を足すと、なぜ 16 の位が必要になる？ |
| 符号付きの加算を復習するとき | 「2の補数」の「加減算」で 127 + 1 を計算して残す。次に −1 + 1 の下位8ビット、桁あふれ、9桁目への繰り上がりを予想する。 | 右から8桁目に入る数は同じなのに、9桁目に出る数が違うのはなぜ？ 数学上の答えが範囲を超えるのはどちら？ |
| 教員が丸めを投影するとき | 「浮動小数点数」の変換ツールで16ビットを選び、10進数の 1.00048828125 と 1.00146484375 を比較する。 | どちらも表せる値のちょうど中間。残す部分の末尾が 0 のときと 1 のときでは、どちらで 1 を加える？ |

予想欄は空欄でも計算できます。予想が外れたら、ヒントを読んで同じ欄で直すか、「解答と途中式を見る」を選びます。どの桁の何を見直したか、その場で説明してみましょう。残した計算はそのページを開いている間だけ表示されます。

## 設計の参考にした公開資料

2026年12月29日参照。各サイトの説明や操作を比較し、教材のコードや図は独自に作成しました。

| 資料 | 参考にした点と今回の選択 |
|---|---|
| [CS Field Guide の数の表現](https://www.csfieldguide.org.nz/en/chapters/data-representation/numbers/)・[公開リポジトリ](https://github.com/uccser/cs-field-guide) | 各ビットの重みと表せる最大値の関係を、15 と 16 を同じ位にそろえた表で追えるようにした。入力した予想を見直すため、カードをめくる操作の追加は見送った。 |
| [Runestone の割り算法](https://runestone.academy/ns/books/published/welcomecs/DataRepresentation/BinaryConversions2.html)・[基数変換とスタック](https://runestone.academy/ns/books/published/pswadsup/basic-ds_converting-decimal-numbers-to-binary-numbers.html?mode=browsing) | 最初に求まる余りが右端になることを、各行の「書く位置」と対応させた。16進数の余りは数値と文字を併記した。スタックの実装解説はこの活動の範囲外とした。 |
| [Binary Addition and Subtraction](https://github.com/maxwell-hauser/py_08_binary_addition_subtraction)・[Sprout24 の加算器](https://www.sprout24.net/adder/) | 右からの繰り上がりと、符号付きの範囲の判定を別々に追えるようにした。24ビットの回路全体を再現すると小さい画面で各桁を読みにくいため、8ビットの筆算を使った。 |
| [Float Toy](https://github.com/evanw/float-toy)・[IEEE-754 Floating Point Converter](https://www.h-schmidt.net/FloatConverter/IEEE754.html) | ビット列と変換後の数値・誤差を一緒に見せる点を生かし、2回の変換過程を並べた。入力を変えた時点で答えが出ないよう、ビットの即時編集は採用していない。 |
| [Berkeley SoftFloat の丸めモード](https://www.jhauser.us/arithmetic/SoftFloat-3/doc/SoftFloat.html) | 最近接偶数丸めに絞り、中間かどうかと残す部分の末尾を説明する。複数の丸めモードの選択は設けず、中点の両側・指数が変わる境界をテストする。 |

## 動作確認

Node.js と Playwright が使える環境で、次の手順で確認できます。静的サイトのためビルドは不要です。

1. `python3 -m http.server 19021 --bind 127.0.0.1` でローカル配信します。
2. 別の端末で `node --test --test-concurrency=1 tests/*.cjs` を実行します。
3. WebKit も利用できる場合は `ENGINE=webkit node --test tests/boundaries.cjs` で予想・訂正・比較を再確認します。

別のポートを使う場合は環境変数 `BASE_URL` と `LESSON_URL` の両方に末尾が `/` のURLを指定してください。`node --test tests/arithmetic.cjs` だけならブラウザ・サーバーは不要です。

- 基数変換は64桁以内で、10進数で 0 〜 9,007,199,254,740,991 を扱います。余りの順序を整数の表記と照合し、各行の商と余りから元の値を復元します。
- 2の補数は1〜16桁の全ビット列を符号付き整数と照合します。8ビットの和・差は全組み合わせで、保存するビット列と各桁への繰り上がりを確認します。引き算では B を反転して 1 を加えた下位8ビットを A に足します。9桁目はこの最後の加算からの繰り上がりです。
- 浮動小数点数は入力を分数として保持し、指定精度で最近接偶数丸めを行います。中点とその前後の十進文字列を正確に生成して検証し、ブラウザでも DataView と照合します。
