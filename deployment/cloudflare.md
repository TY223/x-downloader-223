# Cloudflare Workers と Cloudflare Access

Cloudflare上に本人専用のWebアプリを動かすサーバーを作る経路です。Workers はアプリを動かす場所、Access は本人以外が開けないようにする入口です。共通の同意・停止条件は [AGENTS.md](../AGENTS.md) を参照。

## 費用の目安

公式情報の確認日：2026年12月26日（日本時間）。料金・機能は変わり得るため、導入時に公式資料と当該アカウントの契約状態を再確認する。

| サービス | 無料で利用できる条件 |
| --- | --- |
| [Workers Free](https://developers.cloudflare.com/workers/platform/pricing/) | 1日10万リクエスト、1回の呼び出しあたりCPU時間10ms以内の無料枠。実際のCPU使用量・他のWorkerとの枠の共有状況は未確認。 |
| [Zero Trust Free](https://www.cloudflare.com/plans/zero-trust-services/) | 月額0米ドル、最大50ユーザーの範囲。本人1人にAccessを限定する想定。 |
| [Zero Trustの初期設定](https://developers.cloudflare.com/cloudflare-one/setup/#2-create-a-zero-trust-organization) | 新たにZero Trust組織を作る際はFreeでも支払い情報の入力が必要と公式文書に記載。Free選択時はその登録で課金されない。既存組織を利用できる場合の追加登録の要否、カード以外の支払い方法の可否は未確認。 |

既存の無料枠内で使え、他の課金サービス・有料ドメイン等が不要ならCloudflareの追加月額料金は0米ドルが目安。Workers Paid は公式価格で月額最低5米ドルから、利用量による追加課金があり得る。無料枠を超えた場合の挙動、新規登録、支払い情報、既存有料契約、機能上の制約は実環境で確認する。有料プランへの自動移行はしない。

支払い情報が必要な場合は、まずサーバー（Workers）と本人限定の入口（Access）の役割を説明した上で、どの登録に必要なのか、無料の条件、従量課金の可能性、代替案を案内する。支払い情報をチャットで尋ねない。[停止条件](../AGENTS.md#停止条件と取消し) を適用し、本人が承認した場合に限り公式画面へ案内する。

## 環境固有の配置方法

1. 対象となる本人のアカウント、既存のWorkers、ルート、Accessを確認する。候補名は x-downloader-223。同名の既存資産には手を加えない。
2. [Cloudflare公式のWorker単位のAccess設定](https://developers.cloudflare.com/workers/configuration/cloudflare-access/#protect-one-worker) と [設定例](../wrangler.example.jsonc) を参照する。Workerの新規作成時に必要なら、機密情報のない全要求を拒否する仮のWorkerを使う。実アプリの公開用ルートやプレビューは無効のままとし、本人限定の保護が成立するまで実アプリを配置しない。
3. 対象Workerの本番・プレビュー・別名・カスタムドメイン等、アクセス可能な経路を全て本人限定のAccessポリシーで保護する。不要なルートやプレビューは無効のまま。本人以外、全体グループ、Bypass、全アカウントの設定変更は用いない。認証済みの本人だけが対象の仮Workerに到達すること、未認証は認証ゲートで止まることを確認する。
4. [配置前の検証](../AGENTS.md#配置前の検証) を実施し、保護済みWorkerへ既存のビルド成果物 worker/index.js を配置する。環境の現行仕様に沿い、保存用データベースやXの認証情報を新設しない。再配置によって保護が外れていないことを確認する。
5. [共通の合格条件](../AGENTS.md#共通の合格条件) を実施する。未検証・不合格のまま保護を外して動作させない。ホーム追加や共有が認証URLでうまくいかない場合は、保護を保ったまま手動入力・ブラウザ利用を案内する。
