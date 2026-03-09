# easy Informatix Calculator - 開発ガイド

## プロジェクト概要
情報Ⅰの学習を支援するインタラクティブなWebアプリケーション。  
6つの学習モジュールで構成され、各モジュールは「説明」「体験ツール」「練習問題」の3つのタブを持つ。

## 技術スタック
- **フロントエンド**: HTML5, Vanilla JavaScript, Tailwind CSS + カスタムCSS
- **ビルドツール**: なし（静的HTML）
- **サーバー**: `python3 -m http.server 8000` でローカル確認可能

## ファイル構成
```
├── index.html              # ホームページ（モジュール一覧）
├── base-conversion.html    # 基数変換（2/8/10/16進数）
├── data-size.html          # データ量（画像/音声/動画計算）
├── logical-operations.html # 論理演算（AND/OR/XOR/NOT等）
├── shift-operation.html    # シフト演算（左右シフト）
├── complement.html         # 2の補数（負数表現・加減算）
├── floating-point.html     # 浮動小数点数（IEEE 754）
├── assets/
│   ├── css/custom.css      # カスタムスタイル（CSS変数でテーマ管理）
│   └── js/
│       ├── main.js         # 共通ユーティリティ（テーマ/タブ/通知）
│       ├── base.js         # 基数変換ロジック
│       ├── data.js         # データ量計算ロジック
│       ├── logical.js      # 論理演算ロジック
│       ├── shift.js        # シフト演算ロジック
│       ├── complement.js   # 2の補数ロジック
│       └── floating.js     # 浮動小数点数ロジック
└── README.md
```

## 設計原則
1. **教育優先**: 計算過程をステップバイステップで可視化
2. **情報Ⅰ準拠**: 高校「情報Ⅰ」教科書の内容に準拠
3. **インタラクティブ**: すべての練習問題は入力→確認→フィードバック形式
4. **アクセシビリティ**: ダークモード対応、レスポンシブデザイン

## 開発時の注意点
- 各JSファイルのクラスは `DOMContentLoaded` イベントで初期化
- `NumberFormatter`（main.js）は共通ユーティリティとしてグローバルに利用可能
- シフト演算は8ビット範囲（0-255）で動作、オーバーフロー時は警告表示
- 浮動小数点数は16/32/64bit IEEE 754形式に対応
- 2の補数は8/16ビットモードに対応