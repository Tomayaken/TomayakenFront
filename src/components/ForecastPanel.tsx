import { useEffect, useState } from "react";
import { ApiError, hasApi } from "../services/apiClient";
import {
  getArrivalForecast,
  getSupplyForecast,
  type ArrivalForecastResponse,
  type SupplyForecastResponse,
} from "../services/forecastApi";
import ManualForecastPanel from "./ManualForecastPanel";
import "./ForecastPanel.css";

type ForecastPanelProps = {
  shelters: {
    id: string;
    name: string;
  }[];
  supplies: {
    shelterId: string;
    itemName: string;
    stock: number;
  }[];
};

type ForecastState<T> = {
  data: T | null;
  error: string | null;
};

const POLLING_INTERVAL = 30000;

function useForecast<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  refreshKey: number,
) {
  const [state, setState] = useState<ForecastState<T>>({
    data: null,
    error: null,
  });

  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;

    async function load() {
      if (fetching || controller.signal.aborted) return;

      fetching = true;

      try {
        const data = await fetcher(controller.signal);

        if (!controller.signal.aborted) {
          setState({ data, error: null });
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        const unauthorized =
          error instanceof ApiError &&
          (error.status === 401 || error.status === 403);

        const message =
          error instanceof Error
            ? error.message
            : "予測情報の取得に失敗しました。";

        setState((previous) => ({
          data: unauthorized ? null : previous.data,
          error: message,
        }));
      } finally {
        fetching = false;
      }
    }

    const initialTimer = window.setTimeout(() => {
      void load();
    }, 0);

    const pollingTimer = window.setInterval(() => {
      void load();
    }, POLLING_INTERVAL);

    return () => {
      controller.abort();
      window.clearTimeout(initialTimer);
      window.clearInterval(pollingTimer);
    };
  }, [fetcher, refreshKey]);

  return state;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("ja-JP", {
    timeZone: "Asia/Tokyo",
  });
}

function formatUnit(unit: string, name: string) {
  if (unit === "bottle") return "本";
  if (unit === "meal") return "食";
  if (unit === "piece") {
    return name.includes("毛布") ? "枚" : "個";
  }

  return unit;
}

function formatDistance(meters: number) {
  return meters >= 1000
    ? `${(meters / 1000).toFixed(2)} km`
    : `${meters} m`;
}

function coverageLabel(source: string) {
  switch (source) {
    case "shelter":
      return "避難所別";
    case "overall":
      return "全体平均";
    case "default":
      return "初期設定値";
    default:
      return source;
  }
}

function ForecastError({
  error,
  hasData,
}: {
  error: string | null;
  hasData: boolean;
}) {
  if (!error) return null;

  return (
    <div className="api-forecast-warning" role="alert">
      {error}
      {hasData && (
        <div>
          最後に取得できた情報を表示しています。
        </div>
      )}
    </div>
  );
}

function ArrivalSection({
  refreshKey,
}: {
  refreshKey: number;
}) {
  const { data, error } =
    useForecast<ArrivalForecastResponse>(
      getArrivalForecast,
      refreshKey,
    );

  const totals = (data?.items ?? []).reduce(
    (result, item) => ({
      observed30:
        result.observed30 + item.within30Min.observed,
      estimated30:
        result.estimated30 + item.within30Min.estimated,
      observed60:
        result.observed60 + item.within60Min.observed,
      estimated60:
        result.estimated60 + item.within60Min.estimated,
      observed180:
        result.observed180 + item.within180Min.observed,
      estimated180:
        result.estimated180 + item.within180Min.estimated,
    }),
    {
      observed30: 0,
      estimated30: 0,
      observed60: 0,
      estimated60: 0,
      observed180: 0,
      estimated180: 0,
    },
  );

  return (
    <section className="api-forecast-section">
      <div className="api-forecast-heading">
        <div>
          <h3>避難者の到着予測</h3>
          <p>
            アプリの位置情報とカバー率に基づく
            到着人数の推定です。
          </p>
        </div>

        {data && (
          <span className="api-forecast-time">
            更新：{formatDate(data.calculatedAt)}
          </span>
        )}
      </div>

      <ForecastError
        error={error}
        hasData={data !== null}
      />

      {!data && !error && (
        <p className="api-forecast-empty">
          到着予測を取得しています...
        </p>
      )}

      {data && (
        <>
          {!data.disasterId && (
            <div className="api-forecast-notice">
              現在、発生中の災害はありません。
            </div>
          )}

          <div className="api-forecast-stats">
            {[
              {
                label: "30分以内",
                observed: totals.observed30,
                estimated: totals.estimated30,
              },
              {
                label: "60分以内",
                observed: totals.observed60,
                estimated: totals.estimated60,
              },
              {
                label: "180分以内",
                observed: totals.observed180,
                estimated: totals.estimated180,
              },
            ].map((item) => (
              <div
                className="api-forecast-stat"
                key={item.label}
              >
                <span>{item.label}</span>
                <strong>{item.estimated} 人</strong>
                <small>
                  アプリ観測：{item.observed} 人
                </small>
              </div>
            ))}
          </div>

          <div className="api-forecast-table-wrap">
            <table className="api-forecast-table">
              <thead>
                <tr>
                  <th>避難所</th>
                  <th>現在人数</th>
                  <th>30分以内</th>
                  <th>60分以内</th>
                  <th>180分以内</th>
                  <th>カバー率</th>
                  <th>180分後の収容状況</th>
                </tr>
              </thead>

              <tbody>
                {data.items.map((item) => {
                  const predictedOccupancy =
                    item.shelter.currentOccupancy +
                    item.within180Min.estimated;

                  const overCapacity =
                    predictedOccupancy >
                    item.shelter.capacity;

                  return (
                    <tr key={item.shelter.id}>
                      <td>
                        <strong>
                          {item.shelter.name}
                        </strong>
                      </td>

                      <td>
                        {item.shelter.currentOccupancy} 人
                      </td>

                      {[
                        item.within30Min,
                        item.within60Min,
                        item.within180Min,
                      ].map((window, index) => (
                        <td key={index}>
                          <strong>
                            {window.estimated} 人
                          </strong>
                          <small>
                            観測：{window.observed} 人
                          </small>
                        </td>
                      ))}

                      <td>
                        <strong>
                          {(
                            item.coverage.rate * 100
                          ).toFixed(1)}
                          %
                        </strong>

                        <small>
                          {coverageLabel(
                            item.coverage.source,
                          )}
                        </small>

                        <small>
                          標本数：
                          {item.coverage.sampleSize}
                        </small>
                      </td>

                      <td>
                        <span
                          className={
                            overCapacity
                              ? "api-forecast-negative"
                              : "api-forecast-positive"
                          }
                        >
                          {predictedOccupancy} /{" "}
                          {item.shelter.capacity} 人
                        </span>

                        {overCapacity && (
                          <small className="api-forecast-negative">
                            収容人数超過の見込み
                          </small>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="api-forecast-note">
            到着人数は累積値です。推定人数は
            アプリ未利用者を考慮した補正値であり、
            実際の到着人数を保証するものではありません。
          </p>
        </>
      )}
    </section>
  );
}

function SupplySection({
  days,
  refreshKey,
}: {
  days: number;
  refreshKey: number;
}) {
  const [fetcher] = useState(
    () => (signal: AbortSignal) =>
      getSupplyForecast(days, signal),
  );

  const { data, error } =
    useForecast<SupplyForecastResponse>(
      fetcher,
      refreshKey,
    );

  const [shelterFilter, setShelterFilter] =
    useState("");

  const [supplyFilter, setSupplyFilter] =
    useState("");

  const rows = (data?.shelters ?? []).flatMap(
    (item) =>
      item.supplies.map((supply) => ({
        shelter: item.shelter,
        ...supply,
      })),
  );

  const supplyOptions = Array.from(
    new Map(
      rows.map((row) => [
        row.supply.id,
        row.supply.name,
      ]),
    ),
  );

  const filteredRows = rows.filter(
    (row) =>
      (!shelterFilter ||
        row.shelter.id === shelterFilter) &&
      (!supplyFilter ||
        row.supply.id === supplyFilter),
  );

  const transfers = data?.transfers ?? [];

  const filteredTransfers = transfers.filter(
    (transfer) =>
      (!shelterFilter ||
        transfer.fromShelter.id === shelterFilter ||
        transfer.toShelter.id === shelterFilter) &&
      (!supplyFilter ||
        transfer.supply.id === supplyFilter),
  );

  const shortageRows = filteredRows.filter(
    (row) => row.balance < 0,
  );

  const remainingShortages = shortageRows
    .map((row) => {
      const incoming = transfers
        .filter(
          (transfer) =>
            transfer.toShelter.id ===
              row.shelter.id &&
            transfer.supply.id === row.supply.id,
        )
        .reduce(
          (total, transfer) =>
            total + transfer.quantity,
          0,
        );

      return {
        ...row,
        remaining: Math.max(
          0,
          -row.balance - incoming,
        ),
      };
    })
    .filter((row) => row.remaining > 0);

  return (
    <section className="api-forecast-section">
      <div className="api-forecast-heading">
        <div>
          <h3>物資必要量・融通案</h3>
          <p>
            現在の避難者数と180分以内の
            到着予測に基づく物資配分です。
          </p>
        </div>

        {data && (
          <span className="api-forecast-time">
            更新：{formatDate(data.calculatedAt)}
          </span>
        )}
      </div>

      <ForecastError
        error={error}
        hasData={data !== null}
      />

      {!data && !error && (
        <p className="api-forecast-empty">
          物資予測を取得しています...
        </p>
      )}

      {data && (
        <>
          {!data.disasterId && (
            <div className="api-forecast-notice">
              発生中の災害がないため、
              必要量は0として表示しています。
            </div>
          )}

          <div className="api-forecast-filters">
            <label>
              避難所
              <select
                value={shelterFilter}
                onChange={(event) =>
                  setShelterFilter(event.target.value)
                }
              >
                <option value="">すべて</option>

                {data.shelters.map((item) => (
                  <option
                    key={item.shelter.id}
                    value={item.shelter.id}
                  >
                    {item.shelter.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              物資
              <select
                value={supplyFilter}
                onChange={(event) =>
                  setSupplyFilter(event.target.value)
                }
              >
                <option value="">すべて</option>

                {supplyOptions.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="api-forecast-table-wrap">
            <table className="api-forecast-table">
              <thead>
                <tr>
                  <th>避難所</th>
                  <th>物資</th>
                  <th>対象人数</th>
                  <th>現在庫</th>
                  <th>必要量</th>
                  <th>過不足</th>
                </tr>
              </thead>

              <tbody>
                {filteredRows.map((row) => {
                  const unit = formatUnit(
                    row.supply.unit,
                    row.supply.name,
                  );

                  return (
                    <tr
                      key={`${row.shelter.id}-${row.supply.id}`}
                    >
                      <td>{row.shelter.name}</td>
                      <td>
                        <strong>
                          {row.supply.name}
                        </strong>
                      </td>
                      <td>{row.targetCount} 人</td>
                      <td>
                        {row.currentStock} {unit}
                      </td>
                      <td>
                        {row.required} {unit}
                      </td>
                      <td>
                        <span
                          className={
                            row.balance < 0
                              ? "api-forecast-negative"
                              : "api-forecast-positive"
                          }
                        >
                          {row.balance < 0
                            ? `不足 ${-row.balance}`
                            : row.balance > 0
                              ? `余剰 ${row.balance}`
                              : "0"}{" "}
                          {unit}
                        </span>
                      </td>
                    </tr>
                  );
                })}

                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={6}>
                      該当する物資がありません。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <h4 className="api-forecast-subheading">
            推奨される物資の融通
          </h4>

          {filteredTransfers.length === 0 ? (
            <div className="api-forecast-notice">
              該当する融通案はありません。
            </div>
          ) : (
            <div className="api-forecast-transfers">
              {filteredTransfers.map(
                (transfer, index) => (
                  <div
                    className="api-forecast-transfer"
                    key={`${transfer.supply.id}-${transfer.fromShelter.id}-${transfer.toShelter.id}-${index}`}
                  >
                    <div className="api-forecast-transfer-item">
                      {transfer.supply.name}
                    </div>

                    <div className="api-forecast-route">
                      <strong>
                        {transfer.fromShelter.name}
                      </strong>

                      <span
                        className="api-forecast-arrow"
                        aria-hidden="true"
                      >
                        →
                      </span>

                      <strong>
                        {transfer.toShelter.name}
                      </strong>
                    </div>

                    <div className="api-forecast-transfer-detail">
                      <strong>
                        {transfer.quantity}{" "}
                        {formatUnit(
                          transfer.supply.unit,
                          transfer.supply.name,
                        )}
                      </strong>

                      <span>
                        直線距離：
                        {formatDistance(
                          transfer.distanceMeters,
                        )}
                      </span>
                    </div>
                  </div>
                ),
              )}
            </div>
          )}

          {remainingShortages.length > 0 ? (
            <div className="api-forecast-warning">
              <strong>
                融通後も不足する見込みの物資
              </strong>

              <ul>
                {remainingShortages.map((row) => (
                  <li
                    key={`${row.shelter.id}-${row.supply.id}`}
                  >
                    {row.shelter.name}：
                    {row.supply.name}{" "}
                    {row.remaining}{" "}
                    {formatUnit(
                      row.supply.unit,
                      row.supply.name,
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            filteredRows.length > 0 && (
              <div className="api-forecast-success">
                {shortageRows.length > 0
                  ? "融通案を実行した場合、表示対象の不足は解消する見込みです。"
                  : "表示対象の物資に不足はありません。"}
              </div>
            )
          )}

          <p className="api-forecast-note">
            融通案は提案のみです。
            実際に物資を移送した場合は、
            物資管理画面で出庫・入庫を登録してください。
            距離は道路距離ではなく直線距離です。
          </p>
        </>
      )}
    </section>
  );
}

function ApiForecastPanel() {
  const [days, setDays] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="api-forecast-panel">
      <div className="api-forecast-toolbar">
        <div>
          <h2>到着予測・物資配分</h2>
          <p>
            API連携による予測情報・30秒ごとに自動更新
          </p>
        </div>

        <div className="api-forecast-controls">
          <label>
            物資予測期間
            <select
              value={days}
              onChange={(event) =>
                setDays(Number(event.target.value))
              }
            >
              {Array.from(
                { length: 14 },
                (_, index) => index + 1,
              ).map((day) => (
                <option key={day} value={day}>
                  {day} 日分
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() =>
              setRefreshKey((value) => value + 1)
            }
          >
            更新
          </button>
        </div>
      </div>

      <ArrivalSection refreshKey={refreshKey} />

      <SupplySection
        key={days}
        days={days}
        refreshKey={refreshKey}
      />
    </div>
  );
}

export default function ForecastPanel(
  props: ForecastPanelProps,
) {
  if (!hasApi) {
    return (
      <div>
        <div className="api-forecast-notice">
          API未設定のため、手動予測モードで表示しています。
        </div>

        <ManualForecastPanel {...props} />
      </div>
    );
  }

  return <ApiForecastPanel />;
}