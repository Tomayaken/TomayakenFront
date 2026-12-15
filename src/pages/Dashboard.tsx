import { useCallback, useEffect, useRef, useState } from "react";

import {
  fetchDashboardData,
  DASHBOARD_API_ENABLED,
  type DashboardResponse,
} from "../services/dashboardApi";

import ForecastPanel from "../components/ForecastPanel";
import "./Dashboard.css";

const REFRESH_INTERVAL = 10000;

function getOccupancyRate(current: number, capacity: number) {
  if (capacity <= 0) return 0;
  return (current / capacity) * 100;
}

function getOccupancyStatus(
  rate: number,
  isOverCapacity: boolean
) {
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

  const fetchingRef = useRef(false);
  const mountedRef = useRef(false);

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

  const handleRefresh = useCallback(() => {
    if (fetchingRef.current) return;

    setLoading(true);
    void fetchData();
  }, [fetchData]);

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

  const currentDashboardData =
    data?.dashboardData.filter(
      (item) =>
        item.label === "総避難所数" ||
        item.label === "総避難者数"
    ) ?? [];

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>避難所運営ダッシュボード</h1>

        <p>全避難所の状況を確認できます。</p>

        <span className="demo-label">
          {DASHBOARD_API_ENABLED
            ? "※ APIデータを表示しています"
            : "※ 現在はサンプルデータを表示しています"}
        </span>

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

        {error && (
          <p className="dashboard-error" role="alert">
            {error}
            {data && " 最後に取得したデータを表示しています。"}
          </p>
        )}
      </header>

      {!data && loading && (
        <p role="status">
          ダッシュボードのデータを読み込み中...
        </p>
      )}

      {!data && error && (
        <p>データを表示できません。更新ボタンから再試行してください。</p>
      )}

      {data && (
        <>
          {overCapacityShelters.length > 0 && (
            <section
              className="dashboard-capacity-alert"
              role="alert"
            >
              <strong>
                ⚠ {overCapacityShelters.length}
                か所の避難所で定員を超過しています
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

          <section className="dashboard-cards">
            {currentDashboardData.map((item) => (
              <div
                className="dashboard-card"
                key={item.label}
              >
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

          <ForecastPanel
            shelters={data.shelters}
            supplies={data.supplies}
          />

          <section className="dashboard-section">
            <h2>避難所別の現在状況</h2>

            <div className="dashboard-table-wrapper">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>避難所名</th>
                    <th>現在人数</th>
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

          <section className="dashboard-section">
            <h2>物資在庫情報</h2>

            <div className="dashboard-table-wrapper">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>避難所名</th>
                    <th>物資名</th>
                    <th>現在の在庫数</th>
                    <th>在庫状態</th>
                  </tr>
                </thead>

                <tbody>
                  {data.supplies.map((supply) => (
                    <tr key={supply.id}>
                      <td>{supply.shelterName}</td>
                      <td>{supply.itemName}</td>

                      <td>
                        {supply.stock}
                        {supply.unit}
                      </td>

                      <td>
                        <span
                          className={`status-badge ${
                            supply.stock <= 0
                              ? "status-high"
                              : "status-low"
                          }`}
                        >
                          {supply.stock <= 0
                            ? "在庫なし"
                            : "在庫あり"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}