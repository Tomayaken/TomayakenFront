import { useEffect, useState } from "react";
import type { Shelter } from "../data/mockDashboard";
import { supplies as mockSupplies } from "../data/mockDashboard";
import {
  getShelter,
  getShelterOccupantSummary,
} from "../services/shelterApi";
import type {
  ShelterOccupantSummary,
} from "../services/shelterApi";
import { getShelterSupplies } from "../services/supplyApi";
import type { Supply as ApiSupply } from "../services/supplyApi";
import { ApiError } from "../services/apiClient";
import "./ShelterDetail.css";

type ShelterDetailProps = {
  shelter: Shelter;
  onBack: () => void;
};

type SummaryItem = {
  label: string;
  count: number;
};

const API_ENABLED = Boolean(import.meta.env.VITE_API_BASE_URL);
const REFRESH_INTERVAL = 10000;

function getErrorMessage(
  error: unknown,
  fallback: string
): string {
  return error instanceof Error ? error.message : fallback;
}

function formatUnit(unit: string, supplyName: string): string {
  switch (unit) {
    case "bottle":
      return "本";
    case "meal":
      return "食";
    case "piece":
      return supplyName.includes("毛布") ? "枚" : "個";
    default:
      return unit;
  }
}

// 属性別人数のグラフ
function AttributeBars({
  items,
  total,
}: {
  items: SummaryItem[];
  total: number;
}) {
  return (
    <div className="detail-attribute-bars">
      {items.map((item) => {
        const rate =
          total > 0
            ? Math.min(100, (item.count / total) * 100)
            : 0;

        return (
          <div
            className="detail-attribute-row"
            key={item.label}
          >
            <span className="detail-attribute-label">
              {item.label}
            </span>

            <div
              className="detail-attribute-track"
              aria-hidden="true"
            >
              <div
                className="detail-attribute-fill"
                style={{ width: `${rate}%` }}
              />
            </div>

            <strong className="detail-attribute-count">
              {item.count.toLocaleString()} 人
            </strong>
          </div>
        );
      })}
    </div>
  );
}

// 避難者属性集計の表示
function OccupantSummary({
  summary,
}: {
  summary: ShelterOccupantSummary;
}) {
  const ageItems: SummaryItem[] = [
    {
      label: "乳幼児（0～2歳）",
      count: summary.byAgeGroup.infant,
    },
    {
      label: "子ども（3～12歳）",
      count: summary.byAgeGroup.child,
    },
    {
      label: "成人（13～64歳）",
      count: summary.byAgeGroup.adult,
    },
    {
      label: "高齢者（65歳以上）",
      count: summary.byAgeGroup.elderly,
    },
    {
      label: "不明",
      count: summary.byAgeGroup.unknown,
    },
  ];

  const genderItems: SummaryItem[] = [
    {
      label: "男性",
      count: summary.byGender.male,
    },
    {
      label: "女性",
      count: summary.byGender.female,
    },
    {
      label: "その他",
      count: summary.byGender.other,
    },
    {
      label: "未回答",
      count: summary.byGender.unanswered,
    },
    {
      label: "未入力",
      count: summary.byGender.unknown,
    },
  ];

  const careItems: SummaryItem[] = [
    {
      label: "移動支援",
      count: summary.byCareNeed.mobility,
    },
    {
      label: "介護",
      count: summary.byCareNeed.nursing_care,
    },
    {
      label: "妊娠",
      count: summary.byCareNeed.pregnancy,
    },
    {
      label: "食物アレルギー",
      count: summary.byCareNeed.food_allergy,
    },
    {
      label: "医療的配慮",
      count: summary.byCareNeed.medical,
    },
    {
      label: "視覚",
      count: summary.byCareNeed.visual,
    },
    {
      label: "聴覚",
      count: summary.byCareNeed.hearing,
    },
    {
      label: "その他",
      count: summary.byCareNeed.other,
    },
  ];

  const withoutCareNeeds = Math.max(
    0,
    summary.total -
      summary.withCareNeeds -
      summary.careNeedsUnknown
  );

  return (
    <>
      <div className="detail-summary-cards">
        <div className="detail-summary-card">
          <p>集計対象人数</p>
          <strong>
            {summary.total.toLocaleString()} 人
          </strong>
        </div>

        <div className="detail-summary-card detail-summary-care">
          <p>要配慮者</p>
          <strong>
            {summary.withCareNeeds.toLocaleString()} 人
          </strong>
        </div>

        <div className="detail-summary-card">
          <p>配慮事項なし</p>
          <strong>
            {withoutCareNeeds.toLocaleString()} 人
          </strong>
        </div>

        <div className="detail-summary-card detail-summary-unknown">
          <p>配慮情報未入力</p>
          <strong>
            {summary.careNeedsUnknown.toLocaleString()} 人
          </strong>
        </div>
      </div>

      {summary.total === 0 && (
        <p className="detail-summary-notice">
          現在、この避難所に滞在中の避難者はいません。
        </p>
      )}

      <div className="detail-attribute-grid">
        <div className="detail-attribute-panel">
          <h3>年齢区分</h3>
          <AttributeBars
            items={ageItems}
            total={summary.total}
          />
        </div>

        <div className="detail-attribute-panel">
          <h3>性別</h3>
          <AttributeBars
            items={genderItems}
            total={summary.total}
          />
        </div>
      </div>

      <div className="detail-care-panel">
        <h3>要配慮事項</h3>

        <div className="detail-care-grid">
          {careItems.map((item) => (
            <div
              className={
                item.count > 0
                  ? "detail-care-item detail-care-item-active"
                  : "detail-care-item"
              }
              key={item.label}
            >
              <span>{item.label}</span>
              <strong>
                {item.count.toLocaleString()} 人
              </strong>
            </div>
          ))}
        </div>

        <p className="detail-summary-note">
          1人が複数の配慮事項に該当する場合があるため、
          各項目の合計は要配慮者数と一致しないことがあります。
        </p>
      </div>
    </>
  );
}

// 避難所が変わったときに状態を初期化する
function ShelterDetail(props: ShelterDetailProps) {
  return (
    <ShelterDetailContent
      key={props.shelter.id}
      {...props}
    />
  );
}

function ShelterDetailContent({
  shelter,
  onBack,
}: ShelterDetailProps) {
  const [detail, setDetail] = useState<Shelter>(shelter);
  const [apiSupplies, setApiSupplies] = useState<ApiSupply[]>([]);
  const [summary, setSummary] =
    useState<ShelterOccupantSummary | null>(null);

  const [loading, setLoading] = useState(API_ENABLED);
  const [summaryLoading, setSummaryLoading] =
    useState(API_ENABLED);

  const [detailError, setDetailError] =
    useState<string | null>(null);
  const [supplyError, setSupplyError] =
    useState<string | null>(null);
  const [summaryError, setSummaryError] =
    useState<string | null>(null);

  const [summaryUpdatedAt, setSummaryUpdatedAt] =
    useState<Date | null>(null);

  const shelterId = shelter.id;

  useEffect(() => {
    if (!API_ENABLED) return;

    let active = true;
    let requesting = false;
    let summaryRequesting = false;

    // 避難所情報と物資情報を取得
    const fetchDetail = async () => {
      if (!active || requesting) return;

      requesting = true;

      try {
        const [shelterResult, supplyResult] =
          await Promise.allSettled([
            getShelter(shelterId),
            getShelterSupplies(shelterId),
          ]);

        if (!active) return;

        if (shelterResult.status === "fulfilled") {
          const shelterData = shelterResult.value;

          setDetail({
            id: shelterData.id,
            name: shelterData.name,
            currentCount: shelterData.currentOccupancy,
            predictedCount: null,
            capacity: shelterData.capacity,
            isOverCapacity: shelterData.isOverCapacity,
          });

          setDetailError(null);
        } else {
          setDetailError(
            getErrorMessage(
              shelterResult.reason,
              "避難所情報の取得に失敗しました。"
            )
          );
        }

        if (supplyResult.status === "fulfilled") {
          setApiSupplies(supplyResult.value);
          setSupplyError(null);
        } else {
          setSupplyError(
            getErrorMessage(
              supplyResult.reason,
              "物資情報の取得に失敗しました。"
            )
          );
        }
      } finally {
        requesting = false;

        if (active) {
          setLoading(false);
        }
      }
    };

    // 避難者属性集計を独立して取得
    const fetchSummary = async () => {
      if (!active || summaryRequesting) return;

      summaryRequesting = true;

      try {
        const result =
          await getShelterOccupantSummary(shelterId);

        if (!active) return;

        setSummary(result);
        setSummaryError(null);
        setSummaryUpdatedAt(new Date());
      } catch (err) {
        if (!active) return;

        if (
          err instanceof ApiError &&
          (err.status === 401 || err.status === 403)
        ) {
          setSummary(null);
          setSummaryUpdatedAt(null);
        }

        setSummaryError(
          getErrorMessage(
            err,
            "避難者属性集計の取得に失敗しました。"
          )
        );
      } finally {
        summaryRequesting = false;

        if (active) {
          setSummaryLoading(false);
        }
      }
    };

    const refresh = () => {
      void fetchDetail();
      void fetchSummary();
    };

    const initialTimer = window.setTimeout(refresh, 0);

    const intervalId = window.setInterval(
      refresh,
      REFRESH_INTERVAL
    );

    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [shelterId]);

  const displayedDetail = API_ENABLED ? detail : shelter;

  const occupancyRate =
    displayedDetail.capacity > 0
      ? Math.round(
          (displayedDetail.currentCount /
            displayedDetail.capacity) *
            100
        )
      : 0;

  const isOverCapacity =
    displayedDetail.isOverCapacity ??
    displayedDetail.currentCount > displayedDetail.capacity;

  const status = isOverCapacity
    ? "定員超過"
    : occupancyRate >= 80
      ? "混雑"
      : occupancyRate >= 50
        ? "通常"
        : "空きあり";

  const statusClass = isOverCapacity
    ? "detail-status-danger"
    : occupancyRate >= 80
      ? "detail-status-danger"
      : occupancyRate >= 50
        ? "detail-status-warning"
        : "detail-status-safe";

  const shelterSupplies = mockSupplies.filter(
    (supply) =>
      supply.shelterName === displayedDetail.name
  );

  return (
    <div className="shelter-detail-page">
      <button
        type="button"
        className="detail-back-button"
        onClick={onBack}
      >
        ← 避難所一覧に戻る
      </button>

      <div className="detail-heading">
        <div>
          <h1>{displayedDetail.name}</h1>
          <p>避難所の詳細情報を確認できます。</p>
        </div>

        <span className={`detail-status ${statusClass}`}>
          {status}
        </span>
      </div>

      {loading && (
        <p className="detail-loading">
          避難所情報を読み込み中...
        </p>
      )}

      {detailError && (
        <p role="alert" className="detail-error">
          避難所情報：{detailError}
          （直前の情報を表示しています）
        </p>
      )}

      <div className="detail-stats">
        <div className="detail-stat-card">
          <p>現在の避難者数</p>
          <strong>
            {displayedDetail.currentCount} 人
          </strong>
        </div>

        <div className="detail-stat-card">
          <p>到着見込み人数</p>
          <strong>
            {displayedDetail.predictedCount === null
              ? "—"
              : `${displayedDetail.predictedCount} 人`}
          </strong>
        </div>

        <div className="detail-stat-card">
          <p>収容可能人数</p>
          <strong>
            {displayedDetail.capacity} 人
          </strong>
        </div>

        <div className="detail-stat-card">
          <p>混雑率</p>
          <strong>{occupancyRate}%</strong>
        </div>
      </div>

      <section className="detail-section">
        <h2>収容状況</h2>

        <div className="detail-progress">
          <div
            className="detail-progress-fill"
            style={{
              width: `${Math.max(
                0,
                Math.min(occupancyRate, 100)
              )}%`,
              backgroundColor:
                isOverCapacity || occupancyRate >= 80
                  ? "#ef4444"
                  : occupancyRate >= 50
                    ? "#f59e0b"
                    : "#22c55e",
            }}
          />
        </div>

        <p>
          {displayedDetail.currentCount} /{" "}
          {displayedDetail.capacity} 人
        </p>

        {isOverCapacity && (
          <p className="detail-error" role="alert">
            収容可能人数を{" "}
            {Math.max(
              0,
              displayedDetail.currentCount -
                displayedDetail.capacity
            )}{" "}
            人超過しています。
          </p>
        )}
      </section>

      <section className="detail-section">
        <div className="detail-section-heading">
          <div>
            <h2>避難者属性集計</h2>
            <p className="detail-section-description">
              滞在中の避難者の属性と配慮事項を確認できます。
            </p>
          </div>

          {API_ENABLED && (
            <div className="detail-update-info">
              <span className="detail-auto-update">
                10秒ごとに自動更新
              </span>

              {summaryUpdatedAt && (
                <span className="detail-last-updated">
                  最終更新：
                  {summaryUpdatedAt.toLocaleTimeString("ja-JP")}
                </span>
              )}
            </div>
          )}
        </div>

        {!API_ENABLED && (
          <p className="detail-empty">
            属性集計はAPI接続時に利用できます。
          </p>
        )}

        {API_ENABLED && summaryLoading && (
          <p className="detail-loading">
            避難者属性を読み込み中...
          </p>
        )}

        {summaryError && (
          <p className="detail-error" role="alert">
            {summaryError}
            {summary
              ? "（前回取得した集計結果を表示しています）"
              : ""}
          </p>
        )}

        {summary && (
          <OccupantSummary summary={summary} />
        )}
      </section>

      <section className="detail-section">
        <h2>物資状況</h2>

        {supplyError && (
          <p className="detail-error" role="alert">
            {supplyError}
            {apiSupplies.length > 0
              ? "（前回取得した情報を表示しています）"
              : ""}
          </p>
        )}

        <div className="detail-table-wrapper">
          <table className="detail-table">
            <thead>
              <tr>
                <th>物資名</th>
                <th>在庫数</th>
                <th>必要数</th>
                <th>不足数</th>
                <th>状態</th>
              </tr>
            </thead>

            <tbody>
              {API_ENABLED
                ? apiSupplies.map((supply) => (
                    <tr key={supply.id}>
                      <td>{supply.name}</td>
                      <td>
                        {supply.quantity}{" "}
                        {formatUnit(
                          supply.unit,
                          supply.name
                        )}
                      </td>
                      <td>—</td>
                      <td>—</td>
                      <td>—</td>
                    </tr>
                  ))
                : shelterSupplies.map((supply) => {
                    const shortage = Math.max(
                      0,
                      supply.required - supply.stock
                    );

                    return (
                      <tr key={supply.id}>
                        <td>{supply.itemName}</td>

                        <td>
                          {supply.stock} {supply.unit}
                        </td>

                        <td>
                          {supply.required} {supply.unit}
                        </td>

                        <td>
                          {shortage} {supply.unit}
                        </td>

                        <td>
                          {shortage > 0 ? "不足" : "充足"}
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </table>

          {(API_ENABLED
            ? apiSupplies.length === 0
            : shelterSupplies.length === 0) &&
            !loading && (
              <p className="detail-empty">
                {supplyError && API_ENABLED
                  ? "物資情報を取得できませんでした。"
                  : "物資データがありません。"}
              </p>
            )}
        </div>
      </section>
    </div>
  );
}

export default ShelterDetail;
