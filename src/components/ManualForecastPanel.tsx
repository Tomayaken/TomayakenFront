import { useState } from "react";
import { LuPackage, LuSchool } from "react-icons/lu";
import { calculateBlanketPlan } from "../services/blanketPlan";
import "./ManualForecastPanel.css";

const BLANKET_ITEM_NAME = "毛布";

type ForecastPanelProps = {
  shelters: { id: string; name: string }[];
  supplies: { shelterId: string; itemName: string; stock: number }[];
};

// 入力途中の空欄や不正な値は0人として扱う
function parseCount(value: string | undefined) {
  const count = Math.floor(Number(value));
  return Number.isFinite(count) && count > 0 ? count : 0;
}

export default function ForecastPanel({
  shelters,
  supplies,
}: ForecastPanelProps) {
  // 避難所IDごとの入力値。定期更新で在庫が変わっても入力は残す
  const [arrivalInputs, setArrivalInputs] = useState<Record<string, string>>(
    {}
  );

  const plan = calculateBlanketPlan(
    shelters.map((shelter) => ({
      id: shelter.id,
      name: shelter.name,
      expectedArrivals: parseCount(arrivalInputs[shelter.id]),
      blanketStock: supplies
        .filter(
          (supply) =>
            supply.shelterId === shelter.id &&
            supply.itemName === BLANKET_ITEM_NAME
        )
        .reduce((total, supply) => total + supply.stock, 0),
    }))
  );

  const hasInput = plan.totalExpected > 0;

  return (
    <section className="forecast-panel">
      <header className="forecast-header">
        <h2>到着見込みと毛布の融通案</h2>
        <p>避難所ごとに、これから到着する見込みの人数を入力してください。現在の在庫から、毛布の不足と避難所間の融通案を計算します。</p>
      </header>

      <div className="forecast-section">
        <div className="forecast-condition">
          <strong>計算条件</strong>
          <p>今いる避難者には毛布を配布済みとみなし、これから到着する人に1人1枚ずつ必要として計算します。在庫は物資管理の「毛布」の数を使います。</p>
        </div>

        <div className="forecast-table-wrapper">
          <table className="forecast-table">
            <thead>
              <tr>
                <th>避難所名</th>
                <th>到着見込み人数</th>
                <th>毛布の在庫</th>
                <th>不足数</th>
                <th>融通できる数</th>
              </tr>
            </thead>

            <tbody>
              {plan.shelters.map((shelter) => (
                <tr key={shelter.id}>
                  <td>{shelter.name}</td>
                  <td>
                    <input
                      type="number"
                      className="forecast-input"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      placeholder="0"
                      aria-label={`${shelter.name}の到着見込み人数`}
                      value={arrivalInputs[shelter.id] ?? ""}
                      onChange={(event) =>
                        setArrivalInputs((current) => ({
                          ...current,
                          [shelter.id]: event.target.value,
                        }))
                      }
                    />
                    人
                  </td>
                  <td>{shelter.blanketStock}枚</td>
                  <td className={shelter.shortage > 0 ? "forecast-red" : ""}>
                    {shelter.shortage}枚
                  </td>
                  <td className={shelter.surplus > 0 ? "forecast-green" : ""}>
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
          <h3>融通案</h3>
        </div>

        <div className="forecast-stat-grid">
          <div className="forecast-stat-card">
            <span className="forecast-stat-label">融通前の不足数</span>
            <div className="forecast-stat-value forecast-red">
              {plan.totalShortage}
              <small>枚</small>
            </div>
          </div>

          <div className="forecast-stat-card">
            <span className="forecast-stat-label">融通する数</span>
            <div className="forecast-stat-value forecast-blue">
              {plan.totalTransferred}
              <small>枚</small>
            </div>
          </div>

          <div className="forecast-stat-card">
            <span className="forecast-stat-label">融通後の不足数</span>
            <div
              className={`forecast-stat-value ${
                plan.remainingShortage > 0 ? "forecast-red" : "forecast-green"
              }`}
            >
              {plan.remainingShortage}
              <small>枚</small>
            </div>
          </div>
        </div>

        {plan.transfers.length > 0 && (
          <div className="forecast-transfer-list">
            {plan.transfers.map((transfer) => (
              <div
                className="forecast-transfer-card"
                key={`${transfer.fromId}-${transfer.toId}`}
              >
                <div className="forecast-transfer-node">
                  <span className="forecast-node-icon" aria-hidden="true">
                    <LuPackage />
                  </span>
                  <span className="forecast-node-label">搬出元</span>
                  <strong>{transfer.fromName}</strong>
                </div>

                <div className="forecast-transfer-direction">
                  <strong>毛布 {transfer.quantity}枚</strong>
                  <span className="forecast-arrow" aria-hidden="true">
                    →
                  </span>
                  <span>融通を提案</span>
                </div>

                <div className="forecast-transfer-node">
                  <span className="forecast-node-icon" aria-hidden="true">
                    <LuSchool />
                  </span>
                  <span className="forecast-node-label">搬入先</span>
                  <strong>{transfer.toName}</strong>
                </div>
              </div>
            ))}
          </div>
        )}

        {!hasInput ? (
          <p className="forecast-empty">到着見込み人数を入力すると、融通案を表示します。</p>
        ) : plan.remainingShortage > 0 ? (
          <div className="forecast-result forecast-result-warning" role="status">
            <strong>⚠ 融通しても毛布が{plan.remainingShortage}枚不足します。</strong>
            {plan.shelters
              .filter((shelter) => shelter.remainingShortage > 0)
              .map((shelter) => (
                <p key={shelter.id}>
                  {shelter.name}：あと{shelter.remainingShortage}枚必要
                </p>
              ))}
            <p>追加の調達を検討してください。</p>
          </div>
        ) : (
          <div className="forecast-result forecast-result-success" role="status">
            <strong>✓ 現在の在庫で毛布が足ります。</strong>
            <p>
              {plan.transfers.length > 0
                ? "上の融通案を実施すれば、不足は0枚になります。"
                : "融通しなくても、どの避難所でも不足しません。"}
            </p>
          </div>
        )}

        <p className="forecast-note">※ 融通案は数量だけで作っています。運搬時間や道路状況は考えていません。この画面から在庫の変更や配送の指示はしません。</p>
      </div>
    </section>
  );
}
