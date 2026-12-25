# Muse

共通の同意・環境判定・配置前検証は [AGENTS.md](../AGENTS.md) が正本。

- 現在使える接続・ファイル操作・実行・配置の能力を [環境判定](../AGENTS.md#環境判定エージェント内部用) に沿って確認する。Museに独自の常設ホスティングがあるとは仮定しない。
- サーバー処理と本人限定の公開範囲を満たす既存環境を優先。利用可能なら [ChatGPT Sites](chatgpt.md)、それ以外は [Cloudflare Workers と Access](cloudflare.md) が候補。操作できない環境は案内にとどめ、実装済みと報告しない。
- [共通の合格条件](../AGENTS.md#共通の合格条件) と [セットアップ後の案内](../onboarding/README.md) を参照する。配布者のアカウントや個人用URLを流用しない。
