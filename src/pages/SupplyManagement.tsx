import { useEffect, useRef, useState } from "react";
import { getShelters } from "../services/shelterApi";
import {
  getShelterSupplies,
  getSupplyTransactions,
  addSupply,
  distributeSupply,
} from "../services/supplyApi";
import type {
  Supply,
  SupplyTransaction,
} from "../services/supplyApi";
import "./SupplyManagement.css";

type ShelterOption = {
  id: string;
  name: string;
};

type Transaction = {
  id: string;
  shelterId: string;
  supplyName: string;
  type: "IN" | "OUT";
  quantity: number;
  unit: string;
  date: string;
};

const API_ENABLED = Boolean(
  import.meta.env.VITE_API_BASE_URL?.trim()
);

const REFRESH_INTERVAL = 10000;

const initialShelters: ShelterOption[] = [
  { id: "mock-a", name: "避難所A" },
  { id: "mock-b", name: "避難所B" },
  { id: "mock-c", name: "避難所C" },
];

const initialSupplies: Record<string, Supply[]> = {
  "mock-a": [
    { id: "a-1", name: "食料", quantity: 120, unit: "食" },
    { id: "a-2", name: "飲料水", quantity: 200, unit: "本" },
  ],
  "mock-b": [
    { id: "b-1", name: "食料", quantity: 80, unit: "食" },
    { id: "b-2", name: "毛布", quantity: 40, unit: "枚" },
  ],
  "mock-c": [
    { id: "c-1", name: "飲料水", quantity: 150, unit: "本" },
  ],
};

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

function formatDate(value: string) {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("ja-JP");
}

function convertTransactions(
  items: SupplyTransaction[],
  shelterId: string
): Transaction[] {
  return items.map((item) => ({
    id: item.id,
    shelterId,
    supplyName: item.supply.name,
    type: item.type,
    quantity: item.quantity,
    unit: item.supply.unit,
    date: formatDate(item.createdAt),
  }));
}

function SupplyManagement() {
  const [shelters, setShelters] = useState<ShelterOption[]>(
    API_ENABLED ? [] : initialShelters
  );

  const [selectedShelterId, setSelectedShelterId] = useState(
    API_ENABLED ? "" : "mock-a"
  );

  const [suppliesByShelter, setSuppliesByShelter] = useState<
    Record<string, Supply[]>
  >(API_ENABLED ? {} : initialSupplies);

  const [transactionsByShelter, setTransactionsByShelter] =
    useState<Record<string, Transaction[]>>({});

  const [selectedSupplyId, setSelectedSupplyId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [operation, setOperation] = useState<"IN" | "OUT">("IN");
  const [operatorName, setOperatorName] = useState(
    () => localStorage.getItem("operatorName") ?? ""
  );
  const [note, setNote] = useState("");

  const [loading, setLoading] = useState(API_ENABLED);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [lastUpdatedByShelter, setLastUpdatedByShelter] =
    useState<Record<string, Date>>({});

  const [refreshError, setRefreshError] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  const submittingRef = useRef(false);

  // 入出庫を始めるたびに進める番号
  // 自動更新は開始時の番号と比べ、入出庫が割り込んでいたら結果を捨てる
  const generationRef = useRef(0);

  const lastUpdated = lastUpdatedByShelter[selectedShelterId];

  const supplies = suppliesByShelter[selectedShelterId] ?? [];

  const transactions =
    transactionsByShelter[selectedShelterId] ?? [];

  const currentSupplyId = supplies.some(
    (item) => item.id === selectedSupplyId
  )
    ? selectedSupplyId
    : (supplies[0]?.id ?? "");

  // 避難所一覧の取得
  useEffect(() => {
    if (!API_ENABLED) return;

    let active = true;

    async function loadShelters() {
      setLoading(true);
      setError("");

      try {
        const data = await getShelters();

        if (!active) return;

        const options = data.map((shelter) => ({
          id: shelter.id,
          name: shelter.name,
        }));

        setShelters(options);
        setSelectedShelterId(options[0]?.id ?? "");
      } catch (err) {
        if (!active) return;

        setError(
          err instanceof Error
            ? err.message
            : "避難所一覧の取得に失敗しました。"
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadShelters();

    return () => {
      active = false;
    };
  }, []);

  // 在庫・入出庫履歴の取得と自動更新
  useEffect(() => {
    if (!API_ENABLED || !selectedShelterId) return;

    let active = true;
    let fetching = false;

    async function loadSuppliesAndHistory(initial = false) {
      if (!active || fetching || submittingRef.current) {
        return;
      }

      fetching = true;
      setRefreshing(true);

      const generation = generationRef.current;

      if (initial) {
        setLoading(true);
        setRefreshError("");
      }

      try {
        // 両方の通信が終了するまで待機する
        const [supplyResult, historyResult] =
          await Promise.allSettled([
            getShelterSupplies(selectedShelterId),
            getSupplyTransactions(selectedShelterId),
          ]);

        // 通信中に入出庫が始まった場合、この結果は古い可能性があるため捨てる
        // 最新の情報は入出庫の後の再取得で反映される
        if (!active || generation !== generationRef.current) return;

        if (supplyResult.status === "rejected") {
          throw supplyResult.reason;
        }

        if (historyResult.status === "rejected") {
          throw historyResult.reason;
        }

        setSuppliesByShelter((previous) => ({
          ...previous,
          [selectedShelterId]: supplyResult.value,
        }));

        setTransactionsByShelter((previous) => ({
          ...previous,
          [selectedShelterId]: convertTransactions(
            historyResult.value,
            selectedShelterId
          ),
        }));

        setLastUpdatedByShelter((previous) => ({
          ...previous,
          [selectedShelterId]: new Date(),
        }));

        setRefreshError("");
      } catch (err) {
        if (!active) return;

        setRefreshError(
          err instanceof Error
            ? err.message
            : "物資情報の取得に失敗しました。"
        );
      } finally {
        fetching = false;

        if (active) {
          setRefreshing(false);
          setLoading(false);
        }
      }
    }

    void loadSuppliesAndHistory(true);

    const timer = window.setInterval(() => {
      void loadSuppliesAndHistory();
    }, REFRESH_INTERVAL);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [selectedShelterId]);

  // 対象避難所の変更
  const handleShelterChange = (shelterId: string) => {
    if (submittingRef.current || submitting) return;

    if (shelterId === selectedShelterId) return;

    if (API_ENABLED) {
      setLoading(true);
    }

    setSelectedShelterId(shelterId);
    setSelectedSupplyId("");
    setMessage("");
    setError("");
    setRefreshError("");
  };

  // 入庫・配布処理
  const handleOperation = async () => {
    if (submittingRef.current || submitting || loading) {
      return;
    }

    setError("");
    setMessage("");

    const amount = Number(quantity);

    if (
      !quantity.trim() ||
      !Number.isSafeInteger(amount) ||
      amount <= 0
    ) {
      setError("1以上の整数を入力してください。");
      return;
    }

    if (API_ENABLED && amount > 1000000) {
      setError("数量は100万以下で入力してください。");
      return;
    }

    const target = supplies.find(
      (item) => item.id === currentSupplyId
    );

    if (!target || !selectedShelterId) {
      setError("避難所と物資を選択してください。");
      return;
    }

    if (
      operation === "IN" &&
      !Number.isSafeInteger(target.quantity + amount)
    ) {
      setError("数量が大きすぎます。");
      return;
    }

    if (operation === "OUT" && target.quantity < amount) {
      setError("在庫数を超える数量は配布できません。");
      return;
    }

    submittingRef.current = true;
    generationRef.current += 1;
    setSubmitting(true);

    const successMessage =
      `${target.name}を${amount}${formatUnit(
        target.unit,
        target.name
      )}${operation === "IN" ? "入庫" : "配布"}しました。`;

    try {
      if (API_ENABLED) {
        const updatedSupply =
          operation === "IN"
            ? await addSupply(
                selectedShelterId,
                target.id,
                amount,
                operatorName.trim() || undefined,
                note.trim() || undefined
              )
            : await distributeSupply(
                selectedShelterId,
                target.id,
                amount,
                operatorName.trim() || undefined,
                note.trim() || undefined
              );

        // 入出庫成功時点で在庫を反映
        setSuppliesByShelter((previous) => ({
          ...previous,
          [selectedShelterId]: (
            previous[selectedShelterId] ?? []
          ).map((item) =>
            item.id === target.id ? updatedSupply : item
          ),
        }));

        // 入出庫自体は成功しているため入力を初期化
        setQuantity("");
        setNote("");
        setMessage(successMessage);

        // 最新の在庫と履歴を再取得
        // 入出庫成功後の再取得エラーは別に扱う
        try {
          const [supplyResult, historyResult] =
            await Promise.allSettled([
              getShelterSupplies(selectedShelterId),
              getSupplyTransactions(selectedShelterId),
            ]);

          if (supplyResult.status === "fulfilled") {
            setSuppliesByShelter((previous) => ({
              ...previous,
              [selectedShelterId]: supplyResult.value,
            }));
          }

          if (historyResult.status === "fulfilled") {
            setTransactionsByShelter((previous) => ({
              ...previous,
              [selectedShelterId]: convertTransactions(
                historyResult.value,
                selectedShelterId
              ),
            }));
          }

          if (
            supplyResult.status === "rejected" ||
            historyResult.status === "rejected"
          ) {
            throw new Error(
              "入出庫は完了しましたが、最新情報の再取得に失敗しました。"
            );
          }

          setLastUpdatedByShelter((previous) => ({
            ...previous,
            [selectedShelterId]: new Date(),
          }));

          setRefreshError("");
        } catch (err) {
          setRefreshError(
            err instanceof Error
              ? err.message
              : "最新情報の再取得に失敗しました。"
          );
        }
      } else {
        // モックデータでの入庫・配布
        const updatedSupplies = supplies.map((item) =>
          item.id === target.id
            ? {
                ...item,
                quantity:
                  operation === "IN"
                    ? item.quantity + amount
                    : item.quantity - amount,
              }
            : item
        );

        setSuppliesByShelter((previous) => ({
          ...previous,
          [selectedShelterId]: updatedSupplies,
        }));

        const transaction: Transaction = {
          id: crypto.randomUUID(),
          shelterId: selectedShelterId,
          supplyName: target.name,
          type: operation,
          quantity: amount,
          unit: target.unit,
          date: new Date().toLocaleString("ja-JP"),
        };

        setTransactionsByShelter((previous) => ({
          ...previous,
          [selectedShelterId]: [
            transaction,
            ...(previous[selectedShelterId] ?? []),
          ],
        }));

        setQuantity("");
        setNote("");
        setMessage(successMessage);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "処理に失敗しました。"
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <div className="supply-management-page">
      <h1>物資管理</h1>

      <p className="supply-description">
        避難所ごとの物資在庫・入庫・配布履歴を管理します。
      </p>

      {!API_ENABLED && (
        <p className="supply-mock-notice">
          ※ 現在はサンプルデータで動作しています。
        </p>
      )}

      <div className="supply-field">
        <label htmlFor="shelter-select">対象避難所</label>

        <select
          id="shelter-select"
          value={selectedShelterId}
          disabled={
            loading ||
            submitting ||
            shelters.length === 0
          }
          onChange={(event) =>
            handleShelterChange(event.target.value)
          }
        >
          {shelters.length === 0 && (
            <option value="">避難所がありません</option>
          )}

          {shelters.map((shelter) => (
            <option key={shelter.id} value={shelter.id}>
              {shelter.name}
            </option>
          ))}
        </select>
      </div>

      {/* 自動更新情報 */}
      {API_ENABLED && selectedShelterId && (
        <div className="supply-refresh-info">
          <span className="supply-auto-refresh">
            <span
              className={`supply-refresh-dot ${
                refreshError ? "refresh-error" : ""
              }`}
            />
            自動更新（10秒間隔）
          </span>

          <span className="supply-last-updated">
            最終更新：
            {lastUpdated
              ? lastUpdated.toLocaleTimeString("ja-JP")
              : "未取得"}
          </span>

          {refreshing && !loading && (
            <span className="supply-refreshing">
              更新中...
            </span>
          )}
        </div>
      )}

      {loading && (
        <p role="status">データを読み込み中...</p>
      )}

      {refreshError && (
        <p className="supply-refresh-error" role="alert">
          {refreshError}
          {lastUpdated &&
            " 表示中の情報は最新ではない可能性があります。"}
        </p>
      )}

      {error && (
        <p role="alert" style={{ color: "#dc2626" }}>
          {error}
        </p>
      )}

      {message && (
        <p className="supply-message" role="status">
          {message}
        </p>
      )}

      {/* 在庫一覧 */}
      <section className="supply-section">
        <h2>在庫一覧</h2>

        <div className="supply-table-wrapper">
          <table className="supply-table">
            <thead>
              <tr>
                <th>物資名</th>
                <th>在庫数</th>
                <th>単位</th>
              </tr>
            </thead>

            <tbody>
              {supplies.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>{item.quantity}</td>
                  <td>
                    {formatUnit(item.unit, item.name)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {supplies.length === 0 && !loading && (
          <p className="supply-empty">
            {error || refreshError
              ? "在庫情報を取得できませんでした。"
              : "物資データがありません。"}
          </p>
        )}
      </section>

      {/* 入庫・配布処理 */}
      <section className="supply-section">
        <h2>入庫・配布処理</h2>

        <div className="supply-form">
          <div className="supply-field">
            <label htmlFor="operation-select">操作</label>

            <select
              id="operation-select"
              value={operation}
              disabled={submitting || loading}
              onChange={(event) =>
                setOperation(
                  event.target.value as "IN" | "OUT"
                )
              }
            >
              <option value="IN">入庫</option>
              <option value="OUT">配布</option>
            </select>
          </div>

          <div className="supply-field">
            <label htmlFor="supply-select">物資</label>

            <select
              id="supply-select"
              value={currentSupplyId}
              disabled={
                submitting ||
                loading ||
                supplies.length === 0
              }
              onChange={(event) =>
                setSelectedSupplyId(event.target.value)
              }
            >
              {supplies.length === 0 && (
                <option value="">物資がありません</option>
              )}

              {supplies.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}（
                  {formatUnit(item.unit, item.name)}）
                </option>
              ))}
            </select>
          </div>

          <div className="supply-field">
            <label htmlFor="quantity-input">数量</label>

            <input
              id="quantity-input"
              type="number"
              min="1"
              max={API_ENABLED ? 1000000 : undefined}
              step="1"
              value={quantity}
              disabled={submitting || loading}
              onChange={(event) =>
                setQuantity(event.target.value)
              }
              placeholder="数量を入力"
            />
          </div>

          <div className="supply-field">
            <label htmlFor="operator-name-input">
              担当者名（任意）
            </label>

            <input
              id="operator-name-input"
              type="text"
              value={operatorName}
              disabled={submitting || loading}
              onChange={(event) => {
                const value = event.target.value;
                setOperatorName(value);

                if (value.trim()) {
                  localStorage.setItem("operatorName", value);
                } else {
                  localStorage.removeItem("operatorName");
                }
              }}
              placeholder="例：受付担当A"
            />
          </div>

          <div className="supply-field">
            <label htmlFor="supply-note-input">
              備考（任意）
            </label>

            <input
              id="supply-note-input"
              type="text"
              value={note}
              disabled={submitting || loading}
              onChange={(event) =>
                setNote(event.target.value)
              }
              placeholder="例：朝の配布"
            />
          </div>

          <button
            type="button"
            className="supply-submit-button"
            onClick={() => void handleOperation()}
            disabled={
              submitting ||
              loading ||
              supplies.length === 0 ||
              !selectedShelterId
            }
          >
            {submitting
              ? "処理中..."
              : operation === "IN"
                ? "入庫する"
                : "配布する"}
          </button>
        </div>
      </section>

      {/* 入出庫履歴 */}
      <section className="supply-section">
        <h2>入出庫履歴</h2>

        {transactions.length === 0 ? (
          !loading && (
            <p className="supply-empty">
              {error || refreshError
                ? "履歴情報を取得できませんでした。"
                : "まだ入出庫履歴がありません。"}
            </p>
          )
        ) : (
          <div className="supply-table-wrapper">
            <table className="supply-table">
              <thead>
                <tr>
                  <th>日時</th>
                  <th>物資名</th>
                  <th>操作</th>
                  <th>数量</th>
                </tr>
              </thead>

              <tbody>
                {transactions.map((item) => (
                  <tr key={item.id}>
                    <td>{item.date}</td>
                    <td>{item.supplyName}</td>

                    <td>
                      {item.type === "IN" ? "入庫" : "配布"}
                    </td>

                    <td>
                      {item.quantity}
                      {formatUnit(
                        item.unit,
                        item.supplyName
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default SupplyManagement;
