import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  createDisaster,
  closeDisaster,
  getDisasters,
} from "../services/disasterApi";
import type { Disaster } from "../services/disasterApi";
import {
  ApiError,
  getAdminToken,
} from "../services/apiClient";
import "./DisasterManagement.css";

type DisasterManagementProps = {
  activeDisaster: Disaster | null;
  activeLoading: boolean;
  activeError: string | null;
  onDisasterChanged: () => Promise<void>;
};

const REFRESH_INTERVAL = 10000;

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "通信中にエラーが発生しました。";
}

function formatDate(value: string | null): string {
  if (!value) return "—";

  return new Date(value).toLocaleString("ja-JP");
}

function DisasterManagement({
  activeDisaster,
  activeLoading,
  activeError,
  onDisasterChanged,
}: DisasterManagementProps) {
  const [name, setName] = useState("");
  const [disasters, setDisasters] = useState<Disaster[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(
    null
  );
  const [operationError, setOperationError] = useState<string | null>(
    null
  );
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const mountedRef = useRef(false);
  const fetchingRef = useRef(false);
  const submittingRef = useRef(false);
  const generationRef = useRef(0);

  async function fetchHistory(force = false) {
    if (!mountedRef.current) return;

    if (
      !force &&
      (fetchingRef.current || submittingRef.current)
    ) {
      return;
    }

    const generation = ++generationRef.current;
    fetchingRef.current = true;

    try {
      const result = await getDisasters();

      if (
        !mountedRef.current ||
        generation !== generationRef.current
      ) {
        return;
      }

      setDisasters(result);
      setHistoryError(null);
    } catch (error) {
      if (
        !mountedRef.current ||
        generation !== generationRef.current
      ) {
        return;
      }

      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 403)
      ) {
        setDisasters([]);
      }

      setHistoryError(getErrorMessage(error));
    } finally {
      if (generation === generationRef.current) {
        fetchingRef.current = false;

        if (mountedRef.current) {
          setHistoryLoading(false);
        }
      }
    }
  }

  useEffect(() => {
    mountedRef.current = true;

    const initialTimer = window.setTimeout(() => {
      void fetchHistory();
    }, 0);

    const intervalId = window.setInterval(() => {
      void fetchHistory();
    }, REFRESH_INTERVAL);

    return () => {
      mountedRef.current = false;
      generationRef.current += 1;
      fetchingRef.current = false;

      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, []);

  async function refreshAfterOperation() {
    await Promise.allSettled([
      onDisasterChanged(),
      fetchHistory(true),
    ]);
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      submittingRef.current ||
      activeLoading ||
      activeError ||
      activeDisaster
    ) {
      return;
    }

    const trimmedName = name.trim();

    if (!trimmedName || trimmedName.length > 200) {
      setOperationError(
        "災害名を1〜200文字で入力してください。"
      );
      return;
    }

    if (!getAdminToken()) {
      setOperationError(
        "認証が必要です。再度ログインしてください。"
      );
      return;
    }

    const confirmed = window.confirm(
      `「${trimmedName}」を災害として開始しますか？`
    );

    if (!confirmed) return;

    submittingRef.current = true;
    generationRef.current += 1;
    fetchingRef.current = false;

    setSubmitting(true);
    setOperationError(null);
    setMessage(null);

    try {
      const created = await createDisaster(trimmedName);

      if (mountedRef.current) {
        setName("");
        setMessage(`「${created.name}」を開始しました。`);
      }
    } catch (error) {
      if (mountedRef.current) {
        setOperationError(getErrorMessage(error));
      }
    } finally {
      await refreshAfterOperation();

      submittingRef.current = false;

      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  async function handleClose() {
    if (
      submittingRef.current ||
      activeLoading ||
      activeError ||
      !activeDisaster
    ) {
      return;
    }

    if (!getAdminToken()) {
      setOperationError(
        "認証が必要です。再度ログインしてください。"
      );
      return;
    }

    const confirmed = window.confirm(
      `「${activeDisaster.name}」を終了しますか？\n\n` +
        "すべての避難所で滞在中の避難者が自動的に" +
        "チェックアウトされます。\n\n" +
        "この操作は取り消せません。"
    );

    if (!confirmed) return;

    submittingRef.current = true;
    generationRef.current += 1;
    fetchingRef.current = false;

    setSubmitting(true);
    setOperationError(null);
    setMessage(null);

    try {
      const closed = await closeDisaster(activeDisaster.id);

      if (mountedRef.current) {
        setMessage(`「${closed.name}」を終了しました。`);
      }
    } catch (error) {
      if (mountedRef.current) {
        setOperationError(getErrorMessage(error));
      }
    } finally {
      await refreshAfterOperation();

      submittingRef.current = false;

      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  }

  return (
    <div className="disaster-management-page">
      <div className="disaster-page-heading">
        <h1>災害管理</h1>
        <p>
          災害の開始・終了および過去の災害情報を管理します。
        </p>
      </div>

      {operationError && (
        <p className="disaster-error" role="alert">
          {operationError}
        </p>
      )}

      {message && (
        <p className="disaster-success" role="status">
          {message}
        </p>
      )}

      <section className="disaster-section">
        <h2>現在の災害状況</h2>

        {activeLoading ? (
          <p className="disaster-empty">
            災害情報を読み込み中...
          </p>
        ) : activeError ? (
          <p className="disaster-error" role="alert">
            {activeError}
            <br />
            災害情報を確認できないため、操作を停止しています。
          </p>
        ) : activeDisaster ? (
          <div className="disaster-current-card">
            <div className="disaster-current-heading">
              <h3>{activeDisaster.name}</h3>

              <span className="disaster-status disaster-status-active">
                進行中
              </span>
            </div>

            <dl className="disaster-information">
              <div>
                <dt>開始日時</dt>
                <dd>{formatDate(activeDisaster.startedAt)}</dd>
              </div>

              <div>
                <dt>終了日時</dt>
                <dd>—</dd>
              </div>
            </dl>

            <div className="disaster-close-warning">
              災害を終了すると、すべての避難所で滞在中の
              避難者が自動的にチェックアウトされます。
            </div>

            <button
              type="button"
              className="disaster-close-button"
              onClick={() => void handleClose()}
              disabled={submitting}
            >
              {submitting ? "処理中..." : "災害を終了"}
            </button>
          </div>
        ) : (
          <div className="disaster-start-card">
            <p className="disaster-no-active">
              現在発生中の災害はありません。
            </p>

            <form
              className="disaster-start-form"
              onSubmit={handleCreate}
            >
              <label htmlFor="disaster-name">災害名</label>

              <input
                id="disaster-name"
                type="text"
                placeholder="例：2026年12月 ○○地震"
                value={name}
                maxLength={200}
                required
                disabled={submitting}
                onChange={(event) => setName(event.target.value)}
              />

              <button
                type="submit"
                className="disaster-start-button"
                disabled={submitting || !name.trim()}
              >
                {submitting ? "処理中..." : "災害を開始"}
              </button>
            </form>
          </div>
        )}
      </section>

      <section className="disaster-section">
        <div className="disaster-history-heading">
          <h2>災害履歴</h2>

          <div className="disaster-history-actions">
            <span>10秒ごとに自動更新</span>

            <button
              type="button"
              className="disaster-refresh-button"
              disabled={submitting}
              onClick={() => {
                setHistoryLoading(true);
                void fetchHistory(true);
              }}
            >
              更新
            </button>
          </div>
        </div>

        {historyLoading && (
          <p className="disaster-empty">
            災害履歴を読み込み中...
          </p>
        )}

        {historyError && (
          <p className="disaster-error" role="alert">
            {historyError}
            {disasters.length > 0
              ? "（前回取得した履歴を表示しています）"
              : ""}
          </p>
        )}

        <div className="disaster-table-wrapper">
          <table className="disaster-table">
            <thead>
              <tr>
                <th>災害名</th>
                <th>状態</th>
                <th>開始日時</th>
                <th>終了日時</th>
              </tr>
            </thead>

            <tbody>
              {disasters.map((disaster) => (
                <tr key={disaster.id}>
                  <td>{disaster.name}</td>

                  <td>
                    <span
                      className={`disaster-status ${
                        disaster.status === "active"
                          ? "disaster-status-active"
                          : "disaster-status-closed"
                      }`}
                    >
                      {disaster.status === "active"
                        ? "進行中"
                        : "終了済み"}
                    </span>
                  </td>

                  <td>{formatDate(disaster.startedAt)}</td>
                  <td>{formatDate(disaster.endedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {!historyLoading &&
            !historyError &&
            disasters.length === 0 && (
              <p className="disaster-empty">
                災害履歴がありません。
              </p>
            )}
        </div>
      </section>
    </div>
  );
}

export default DisasterManagement;