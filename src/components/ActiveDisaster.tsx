import type { Disaster } from "../services/disasterApi";
import "./ActiveDisaster.css";

type ActiveDisasterProps = {
  disaster: Disaster | null;
  loading: boolean;
  error: string | null;
  onManage: () => void;
};

function ActiveDisaster({
  disaster,
  loading,
  error,
  onManage,
}: ActiveDisasterProps) {
  return (
    <div
      className={`active-disaster-banner ${
        error
          ? "active-disaster-error"
          : disaster
            ? "active-disaster-warning"
            : "active-disaster-normal"
      }`}
    >
      <div className="active-disaster-information">
        {loading ? (
          <strong>災害情報を取得中...</strong>
        ) : error ? (
          <>
            <strong>災害情報の取得に失敗しました</strong>
            <span>{error}</span>

            {disaster && (
              <span>
                前回取得した災害：{disaster.name}
              </span>
            )}
          </>
        ) : disaster ? (
          <>
            <strong>⚠ 発生中の災害：{disaster.name}</strong>
            <span>
              開始日時：
              {new Date(disaster.startedAt).toLocaleString("ja-JP")}
            </span>
          </>
        ) : (
          <strong>現在発生中の災害はありません</strong>
        )}
      </div>

      <button
        type="button"
        className="active-disaster-button"
        onClick={onManage}
      >
        災害管理へ
      </button>
    </div>
  );
}

export default ActiveDisaster;