
import { useCallback, useEffect, useRef, useState } from "react";

import {
  fetchDashboardData,
  DASHBOARD_API_ENABLED,
  type DashboardResponse,
} from "../services/dashboardApi";

import "./Dashboard.css";

const REFRESH_INTERVAL = 10000;

// 混雑率を計算
function getOccupancyRate(current: number, capacity: number) {
  if (capacity <= 0) return 0;
  return (current / capacity) * 100;
}

// 混雑状態を判定
function getOccupancyStatus(rate: number, isOverCapacity: boolean) {
  if (isOverCapacity) return "定員超過";
  if (rate >= 80) return "混雑";
  if (rate >= 50) return "普通";
  return "空き";
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // 重複通信を防止
  const fetchingRef = useRef(false);

  // 画面表示中かどうかを管理
  const mountedRef = useRef(false);

  // データ取得処理
  const fetchData = useCallback(async () => {
    if (fetchingRef.current) return;

    fetchingRef.current = true;

    try {
      const result = await fetchDashboardData();

      if (!mountedRef.current) return;

      setData(result);
      setLastUpdated(new Date());
      setError(null);
    } catch {
      if (mountedRef.current) {
        setError("データの取得に失敗しました。");
      }
    } finally {
      fetchingRef.current = false;

      if (mountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  // 手動更新
  const handleRefresh = useCallback(() => {
    if (fetchingRef.current) return;

    setLoading(true);
    void fetchData();
  }, [fetchData]);

  // 初回取得と10秒間隔の自動更新
  useEffect(() => {
    mountedRef.current = true;

    const initialTimer = window.setTimeout(() => {
      void fetchData();
    }, 0);

    // 定期更新ではボタンの表示を変えないよう、loading を立てずに取得する
    const timer = DASHBOARD_API_ENABLED
      ? window.setInterval(() => {
          void fetchData();
        }, REFRESH_INTERVAL)
      : undefined;

    return () => {
      mountedRef.current = false;
      window.clearTimeout(initialTimer);

      if (timer !== undefined) {
        window.clearInterval(timer);
      }
    };
  }, [fetchData]);

  const overCapacityShelters =
    data?.shelters.filter((shelter) => shelter.isOverCapacity) ?? [];

  return (
    <main className="dashboard">
      {/* ヘッダー */}
      <header className="dashboard-header">
        <h1>避難所運営ダッシュボード</h1>

        <p>全避難所の状況を確認できます。</p>

        <span className="demo-label">
          {DASHBOARD_API_ENABLED
            ? "※ APIデータを表示しています（予測・必要量は未取得）"
            : "※ 現在はサンプルデータを表示しています"}
        </span>

        {/* 更新操作 */}
        <div className="dashboard-actions">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="refresh-button"
          >
            {loading ? "更新中..." : "更新"}
          </button>

          {DASHBOARD_API_ENABLED && (
            <span className="dashboard-auto-refresh">
              <span
                className={`dashboard-refresh-dot ${
                  error ? "refresh-error" : ""
                }`}
              />
              自動更新（10秒間隔）
            </span>
          )}

          {lastUpdated && (
            <span className="last-updated">
              最終更新：
              {lastUpdated.toLocaleTimeString("ja-JP")}
            </span>
          )}
        </div>

        {/* エラー表示 */}
        {error && (
          <p className="dashboard-error" role="alert">
            {error}
            {data && " 最後に取得したデータを表示しています。"}
          </p>
        )}
      </header>

      {/* 初回読み込み中 */}
      {!data && loading && (
        <p role="status">
          ダッシュボードのデータを読み込み中...
        </p>
      )}

      {/* 初回取得失敗時 */}
      {!data && error && (
        <p>
          データを表示できません。更新ボタンから再試行してください。
        </p>
      )}

      {data && (
        <>
          {/* 定員超過警告 */}
          {overCapacityShelters.length > 0 && (
            <section className="dashboard-capacity-alert" role="alert">
              <strong>
                ⚠ {overCapacityShelters.length}か所の避難所で定員を超過しています
              </strong>

              <ul>
                {overCapacityShelters.map((shelter) => (
                  <li key={shelter.id}>
                    {shelter.name}：
                    {shelter.currentCount}人 / {shelter.capacity}人
                    （{shelter.currentCount - shelter.capacity}人超過）
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* ① 集計カード */}
          <section className="dashboard-cards">
            {data.dashboardData.map((item) => (
              <div className="dashboard-card" key={item.label}>
                <p className="card-label">{item.label}</p>

                <div className="card-value">
                  {item.value === null
                    ? "未取得"
                    : item.value.toLocaleString()}

                  <span className="card-unit">
                    {item.value === null ? "" : item.unit}
                  </span>
                </div>
              </div>
            ))}
          </section>

          {/* ② 避難所別の状況 */}
          <section className="dashboard-section">
            <h2>避難所別の状況</h2>

            <div className="dashboard-table-wrapper">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>避難所名</th>
                    <th>現在人数</th>
                    <th>到着見込み人数</th>
                    <th>収容可能人数</th>
                    <th>混雑率</th>
                    <th>状態</th>
                  </tr>
                </thead>

                <tbody>
                  {data.shelters.map((shelter) => {
                    const rate = getOccupancyRate(
                      shelter.currentCount,
                      shelter.capacity
                    );

                    const status = getOccupancyStatus(
                      rate,
                      shelter.isOverCapacity
                    );

                    return (
                      <tr
                        key={shelter.id}
                        className={
                          shelter.isOverCapacity
                            ? "dashboard-over-capacity-row"
                            : undefined
                        }
                      >
                        <td>{shelter.name}</td>
                        <td>{shelter.currentCount}人</td>

                        <td>
                          {shelter.predictedCount === null
                            ? "未取得"
                            : `+${shelter.predictedCount}人`}
                        </td>

                        <td>{shelter.capacity}人</td>

                        <td>
                          <div className="occupancy-cell">
                            <div className="occupancy-bar">
                              <div
                                className={`occupancy-fill ${
                                  shelter.isOverCapacity || rate >= 80
                                    ? "high"
                                    : rate >= 50
                                      ? "medium"
                                      : "low"
                                }`}
                                style={{
                                  width: `${Math.min(rate, 100)}%`,
                                }}
                              />
                            </div>

                            <span>{rate.toFixed(1)}%</span>
                          </div>
                        </td>

                        <td>
                          <span
                            className={`status-badge ${
                              shelter.isOverCapacity
                                ? "dashboard-status-over-capacity"
                                : rate >= 80
                                  ? "status-high"
                                  : rate >= 50
                                    ? "status-medium"
                                    : "status-low"
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* ③ 物資不足情報 */}
          <section className="dashboard-section">
            <h2>物資不足情報</h2>

            <div className="dashboard-table-wrapper">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>避難所名</th>
                    <th>物資名</th>
                    <th>現在の在庫数</th>
                    <th>必要量</th>
                    <th>不足量</th>
                    <th>状態</th>
                  </tr>
                </thead>

                <tbody>
                  {data.supplies.map((supply) => {
                    const shortage =
                      supply.required === null
                        ? null
                        : Math.max(0, supply.required - supply.stock);

                    return (
                      <tr key={supply.id}>
                        <td>{supply.shelterName}</td>
                        <td>{supply.itemName}</td>

                        <td>
                          {supply.stock}
                          {supply.unit}
                        </td>

                        <td>
                          {supply.required === null
                            ? "未取得"
                            : `${supply.required}${supply.unit}`}
                        </td>

                        <td className="shortage-value">
                          {shortage === null
                            ? "未算出"
                            : `${shortage}${supply.unit}`}
                        </td>

                        <td>
                          <span
                            className={`status-badge ${
                              shortage === null
                                ? ""
                                : shortage > 0
                                  ? "status-high"
                                  : "status-low"
                            }`}
                          >
                            {shortage === null
                              ? "未判定"
                              : shortage > 0
                                ? "不足"
                                : "充足"}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
