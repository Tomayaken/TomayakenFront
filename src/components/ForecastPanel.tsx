import { useState } from "react";
import { getMockForecast } from "../services/forecastApi";
import "./ForecastPanel.css";

export default function ForecastPanel() {
  const [reserveUnknown, setReserveUnknown] = useState(true);

  const forecast = getMockForecast(reserveUnknown);

  return (
    <section className="forecast-panel">
      <header className="forecast-header">
        <div>
          <h2>到着予測・物資融通支援</h2>
          <p>
            避難者の到着見込みに基づいて、
            必要な物資と避難所間の融通案を確認します。
          </p>
        </div>

        <span className="forecast-demo-badge">
          模擬データ
        </span>
      </header>

      <div className="forecast-demo-notice">
        <strong>デモモード</strong>
        <p>
          このセクションの人数・在庫・融通案は
          模擬データによる計算結果です。
          実際の避難所の状況や在庫とは連動していません。
        </p>
      </div>

      <div className="forecast-section">
        <div className="forecast-section-heading">
          <h3>避難者の到着予測</h3>
          <span className="forecast-period">
            今後{forecast.horizonMinutes}分
          </span>
        </div>

        <div className="forecast-stat-grid">
          <div className="forecast-stat-card">
            <span className="forecast-stat-label">
              移動申告人数
            </span>
            <div className="forecast-stat-value forecast-blue">
              {forecast.totalDeclared}
              <small>人</small>
            </div>
          </div>

          <div className="forecast-stat-card">
            <span className="forecast-stat-label">
              1時間以内の到着見込み
            </span>
            <div className="forecast-stat-value forecast-green">
              {forecast.totalExpected}
              <small>人</small>
            </div>
          </div>

          <div className="forecast-stat-card">
            <span className="forecast-stat-label">
              到着時刻未定
            </span>
            <div className="forecast-stat-value forecast-orange">
              {forecast.totalUnknown}
              <small>人</small>
            </div>
          </div>
        </div>

        <div className="forecast-table-wrapper">
          <table className="forecast-table">
            <thead>
              <tr>
                <th>避難所名</th>
                <th>移動申告人数</th>
                <th>1時間以内</th>
                <th>到着時刻未定</th>
              </tr>
            </thead>

            <tbody>
              {forecast.shelters.map((shelter) => (
                <tr key={shelter.id}>
                  <td>{shelter.name}</td>
                  <td>{shelter.declaredCount}人</td>
                  <td className="forecast-green">
                    {shelter.expectedWithinHour}人
                  </td>
                  <td
                    className={
                      shelter.unknownArrivalCount > 0
                        ? "forecast-orange"
                        : ""
                    }
                  >
                    {shelter.unknownArrivalCount}人
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="forecast-note">
          ※ 行き先を申告した避難者のみを予測対象とします。
          未申告者を含む総到着人数の予測ではありません。
        </p>
      </div>

      <div className="forecast-section">
        <div className="forecast-section-heading">
          <h3>毛布の必要量・不足予測</h3>
          <span className="forecast-period">
            1人につき1枚
          </span>
        </div>

        <div className="forecast-condition">
          <strong>計算条件</strong>

          <p>
            現在の滞在者には毛布を配布済みと仮定し、
            新しく到着する避難者の分を計算します。
          </p>

          <label className="forecast-checkbox">
            <input
              type="checkbox"
              checked={reserveUnknown}
              onChange={(event) =>
                setReserveUnknown(event.target.checked)
              }
            />
            到着時刻未定の避難者の分も確保する
          </label>
        </div>

        <div className="forecast-table-wrapper">
          <table className="forecast-table">
            <thead>
              <tr>
                <th>避難所名</th>
                <th>未配布の毛布</th>
                <th>必要数</th>
                <th>不足数</th>
                <th>融通可能数</th>
              </tr>
            </thead>

            <tbody>
              {forecast.shelters.map((shelter) => (
                <tr key={shelter.id}>
                  <td>{shelter.name}</td>
                  <td>{shelter.blanketStock}枚</td>
                  <td>{shelter.requiredBlankets}枚</td>
                  <td
                    className={
                      shelter.shortage > 0
                        ? "forecast-red"
                        : ""
                    }
                  >
                    {shelter.shortage}枚
                  </td>
                  <td
                    className={
                      shelter.surplus > 0
                        ? "forecast-green"
                        : ""
                    }
                  >
                    {shelter.surplus}枚
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="forecast-section">
        <div className="forecast-section-heading">
          <h3>推奨する物資融通案</h3>
          <span className="forecast-period">
            毛布
          </span>
        </div>

        <div className="forecast-stat-grid">
          <div className="forecast-stat-card">
            <span className="forecast-stat-label">
              融通前の不足数
            </span>
            <div className="forecast-stat-value forecast-red">
              {forecast.totalShortage}
              <small>枚</small>
            </div>
          </div>

          <div className="forecast-stat-card">
            <span className="forecast-stat-label">
              融通提案数
            </span>
            <div className="forecast-stat-value forecast-blue">
              {forecast.totalTransferred}
              <small>枚</small>
            </div>
          </div>

          <div className="forecast-stat-card">
            <span className="forecast-stat-label">
              融通後の不足数
            </span>
            <div
              className={`forecast-stat-value ${
                forecast.remainingShortage > 0
                  ? "forecast-red"
                  : "forecast-green"
              }`}
            >
              {forecast.remainingShortage}
              <small>枚</small>
            </div>
          </div>
        </div>

        {forecast.transfers.length > 0 ? (
          <div className="forecast-transfer-list">
            {forecast.transfers.map((transfer) => (
              <div
                className="forecast-transfer-card"
                key={`${transfer.fromId}-${transfer.toId}`}
              >
                <div className="forecast-transfer-node">
                  <span className="forecast-node-icon">
                    📦
                  </span>
                  <span className="forecast-node-label">
                    搬出元
                  </span>
                  <strong>{transfer.fromName}</strong>
                </div>

                <div className="forecast-transfer-direction">
                  <strong>
                    毛布 {transfer.quantity}枚
                  </strong>
                  <span
                    className="forecast-arrow"
                    aria-hidden="true"
                  >
                    →
                  </span>
                  <span>融通を提案</span>
                </div>

                <div className="forecast-transfer-node">
                  <span className="forecast-node-icon">
                    🏫
                  </span>
                  <span className="forecast-node-label">
                    搬入先
                  </span>
                  <strong>{transfer.toName}</strong>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="forecast-empty">
            現在、実行可能な融通案はありません。
          </p>
        )}

        <div
          className={`forecast-result ${
            forecast.remainingShortage > 0
              ? "forecast-result-warning"
              : "forecast-result-success"
          }`}
          role="status"
        >
          {forecast.remainingShortage > 0 ? (
            <>
              <strong>
                ⚠ 融通後も毛布が
                {forecast.remainingShortage}枚不足します。
              </strong>

              {forecast.shelters
                .filter(
                  (shelter) => shelter.remainingShortage > 0
                )
                .map((shelter) => (
                  <p key={shelter.id}>
                    {shelter.name}：
                    あと{shelter.remainingShortage}枚必要
                  </p>
                ))}

              <p>追加調達を検討してください。</p>
            </>
          ) : (
            <>
              <strong>✓ 毛布の不足を解消できます。</strong>
              <p>
                現在の計算条件では、
                提案実施後の不足数は0枚です。
              </p>
            </>
          )}
        </div>

        <p className="forecast-note">
          ※ 融通案は数量に基づく提案です。
          運搬時間や道路状況は考慮していません。
          実際の在庫変更や配送指示は行いません。
        </p>
      </div>
    </section>
  );
}