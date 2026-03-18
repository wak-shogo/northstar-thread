# Northstar Thread

方針の主線、顧客ニーズ、アプリ改善/新機能仕様、進捗タスクを一画面でつなげて管理するためのローカル運用向けアプリです。

## Stack

- `Express`
- `SQLite`
- Vanilla HTML/CSS/JavaScript
- `Docker Compose` で即起動

## Quick Start

### 1. Clone

```bash
git clone https://github.com/wak-shogo/northstar-thread.git
cd northstar-thread
```

### 2. Run with Docker

```bash
docker compose up --build
```

起動後: `http://localhost:3000`

SQLite のデータは `./data/app.db` に保存されます。

## Local Run Without Docker

前提:

- Node.js `18+`
- `npm`

```bash
npm install
npm start
```

## Data Model

- `Main Line`: プロジェクト方針、成果指標、時間軸
- `Customer Needs`: 顧客課題や根拠
- `Initiatives / Specs`: 改善案、新機能、仕様メモ
- `Progress Tasks`: 実装・検証・リリース進捗

## Notes

- 初回起動時にサンプルデータが自動投入されます。
- すべて SQLite 1 ファイルに保存されるので、バックアップは `data/app.db` をコピーすれば十分です。
