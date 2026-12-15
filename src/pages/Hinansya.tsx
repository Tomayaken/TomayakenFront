import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  getEvacueeData,
  type Evacuee,
  type EvacueeData,
  type EvacueeUser,
} from "../services/evacueeApi";

import { ApiError, hasApi } from "../services/apiClient";
import { mockEvacueeData } from "../data/mockEvacuees";

import "./Hinansya.css";

const POLLING_INTERVAL = 10000;

type CareFilter = "all" | "none" | "required" | "unknown";

type CareNeed = NonNullable<EvacueeUser["careNeeds"]>[number];

const AGE_LABELS: Record<
  NonNullable<EvacueeUser["ageGroup"]>,
  string
> = {
  infant: "乳幼児（0〜2歳）",
  child: "子ども（3〜12歳）",
  adult: "成人（13〜64歳）",
  elderly: "高齢者（65歳以上）",
};

const GENDER_LABELS: Record<
  NonNullable<EvacueeUser["gender"]>,
  string
> = {
  male: "男性",
  female: "女性",
  other: "その他",
  unanswered: "回答しない",
};

const CARE_LABELS: Record<CareNeed, string> = {
  mobility: "移動支援",
  nursing_care: "介護",
  pregnancy: "妊娠",
  food_allergy: "食物アレルギー",
  medical: "医療的配慮",
  visual: "視覚障がい",
  hearing: "聴覚障がい",
  other: "その他",
};

function getCareStatus(user: EvacueeUser): CareFilter {
  if (user.careNeeds === null) {
    return "unknown";
  }

  if (user.careNeeds.length === 0) {
    return "none";
  }

  return "required";
}

// 同じ世帯でも別の避難所にいれば別のグループにする
function getHouseholdKey(evacuee: Evacuee): string {
  return `${evacuee.shelterId}:${evacuee.user.householdId}`;
}

// 空白（全角を含む）の有無と大文字・小文字を区別せずに比べる
function normalizeName(value: string): string {
  return value.replace(/\s/g, "").toLowerCase();
}

function formatDate(value: string | Date): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "不明";
  }

  return date.toLocaleString("ja-JP", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Hinansya() {
  // API の接続先がないときは仮データで表示する（ほかの画面と同じ扱い）
  const [data, setData] = useState<EvacueeData | null>(
    hasApi ? null : mockEvacueeData
  );
  const [search, setSearch] = useState("");
  const [selectedShelter, setSelectedShelter] = useState("all");

  const [selectedCare, setSelectedCare] =
    useState<CareFilter>("all");

  const [groupByHousehold, setGroupByHousehold] =
    useState(true);

  const [loading, setLoading] = useState(hasApi);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(
    null
  );

  const mountedRef = useRef(false);
  const fetchingRef = useRef(false);

  const refresh = useCallback(async () => {
    if (!hasApi || fetchingRef.current) {
      return;
    }

    fetchingRef.current = true;
    setRefreshing(true);

    try {
      const result = await getEvacueeData();

      if (!mountedRef.current) {
        return;
      }

      setData(result);
      setError("");
      setLastUpdated(new Date());
    } catch (err) {
      if (!mountedRef.current) {
        return;
      }

      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        setData(null);
        setLastUpdated(null);
      }

      setError(
        err instanceof Error
          ? err.message
          : "避難者情報の取得に失敗しました。"
      );
    } finally {
      fetchingRef.current = false;

      if (mountedRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    if (!hasApi) {
      return () => {
        mountedRef.current = false;
      };
    }

    const initialTimer = window.setTimeout(() => {
      void refresh();
    }, 0);

    const timer = window.setInterval(() => {
      void refresh();
    }, POLLING_INTERVAL);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [refresh]);

  const evacuees = useMemo(
    () => data?.evacuees ?? [],
    [data]
  );

  const shelters = data?.shelters ?? [];

  // 避難所の絞り込みだけを反映した入所者（集計カードと世帯の情報に使う）
  const shelterEvacuees = useMemo(
    () =>
      evacuees
        .filter(
          (evacuee) =>
            selectedShelter === "all" ||
            evacuee.shelterId === selectedShelter
        )
        .sort(
          (a, b) =>
            a.shelterName.localeCompare(b.shelterName, "ja") ||
            a.checkedInAt.localeCompare(b.checkedInAt)
        ),
    [evacuees, selectedShelter]
  );

  const summary = useMemo(() => {
    let required = 0;
    let none = 0;
    let unknown = 0;

    for (const evacuee of shelterEvacuees) {
      const status = getCareStatus(evacuee.user);

      if (status === "required") {
        required++;
      } else if (status === "none") {
        none++;
      } else {
        unknown++;
      }
    }

    return {
      total: shelterEvacuees.length,
      required,
      none,
      unknown,
    };
  }, [shelterEvacuees]);

  const filteredEvacuees = useMemo(() => {
    const keyword = normalizeName(search);

    return shelterEvacuees.filter((evacuee) => {
      const matchesSearch = normalizeName(
        evacuee.user.name
      ).includes(keyword);

      const matchesCare =
        selectedCare === "all" ||
        getCareStatus(evacuee.user) === selectedCare;

      return matchesSearch && matchesCare;
    });
  }, [shelterEvacuees, search, selectedCare]);

  // 世帯の代表者（最初に入所した人）と人数。検索などで隠れた人も数える
  const households = useMemo(() => {
    const map = new Map<
      string,
      { representative: string; size: number }
    >();

    for (const evacuee of shelterEvacuees) {
      const key = getHouseholdKey(evacuee);
      const household = map.get(key);

      if (household) {
        household.size++;
      } else {
        map.set(key, {
          representative: evacuee.user.name,
          size: 1,
        });
      }
    }

    return map;
  }, [shelterEvacuees]);

  const householdGroups = useMemo(() => {
    const groups = new Map<string, Evacuee[]>();

    for (const evacuee of filteredEvacuees) {
      const key = getHouseholdKey(evacuee);
      const members = groups.get(key) ?? [];

      members.push(evacuee);
      groups.set(key, members);
    }

    return Array.from(groups.entries());
  }, [filteredEvacuees]);

  function renderEvacueeRow(evacuee: Evacuee) {
    const user = evacuee.user;
    const careStatus = getCareStatus(user);

    return (
      <tr key={evacuee.id}>
        <td className="evacuees-person-name">
          {user.name}
        </td>

        <td>{evacuee.shelterName}</td>

        <td>
          {user.ageGroup === null
            ? "未入力"
            : AGE_LABELS[user.ageGroup]}
        </td>

        <td>
          {user.gender === null
            ? "未入力"
            : GENDER_LABELS[user.gender]}
        </td>

        <td>
          {formatDate(evacuee.checkedInAt)}
        </td>

        <td>
          <div className="evacuees-care-list">
            {careStatus === "unknown" && (
              <span className="evacuees-status is-checking">
                未入力
              </span>
            )}

            {careStatus === "none" && (
              <span className="evacuees-status is-safe">
                配慮不要
              </span>
            )}

            {user.careNeeds?.map((care) => (
              <span
                key={care}
                className="evacuees-status is-support"
              >
                {CARE_LABELS[care]}
              </span>
            ))}
          </div>

          {user.careNeeds?.includes("other") &&
            user.careNeedsOther && (
              <p className="evacuees-care-note">
                {user.careNeedsOther}
              </p>
            )}
        </td>
      </tr>
    );
  }

  return (
    <section className="evacuees-page">
      <header className="evacuees-heading">
        <div>
          <h1>避難者管理</h1>
          <p>
            現在避難所に滞在している避難者の情報を確認できます。
          </p>
        </div>

        <div className="evacuees-update">
          <span>
            最終更新：
            {!hasApi
              ? "仮データを表示中"
              : lastUpdated
                ? formatDate(lastUpdated)
                : "未取得"}
          </span>

          <button
            type="button"
            className="evacuees-refresh-button"
            disabled={!hasApi || refreshing}
            onClick={() => void refresh()}
          >
            {refreshing ? "更新中..." : "更新"}
          </button>
        </div>
      </header>

      {error && (
        <div className="evacuees-message is-error" role="alert">
          <strong>避難者情報の取得に失敗しました。</strong>
          <p>{error}</p>

          {data && (
            <p>
              前回取得した情報を表示しています。
              最新の情報ではない可能性があります。
            </p>
          )}
        </div>
      )}

      {!error && data && data.failedShelterNames.length > 0 && (
        <div className="evacuees-message is-warning" role="status">
          次の避難所の入所者を取得できませんでした：
          {data.failedShelterNames.join("、")}
        </div>
      )}

      <div
        className="evacuees-summary"
        aria-label="避難者の概要"
      >
        <article className="evacuees-summary-card">
          <span>現在の入所者数</span>
          <strong>
            {data ? summary.total : "—"}
            <small> 人</small>
          </strong>
        </article>

        <article className="evacuees-summary-card evacuees-summary-safe">
          <span>要配慮事項なし</span>
          <strong>
            {data ? summary.none : "—"}
            <small> 人</small>
          </strong>
        </article>

        <article className="evacuees-summary-card evacuees-summary-support">
          <span>要配慮者数</span>
          <strong>
            {data ? summary.required : "—"}
            <small> 人</small>
          </strong>
        </article>

        <article className="evacuees-summary-card evacuees-summary-checking">
          <span>配慮情報未入力</span>
          <strong>
            {data ? summary.unknown : "—"}
            <small> 人</small>
          </strong>
        </article>
      </div>

      <div className="evacuees-toolbar">
        <label>
          <span className="evacuees-sr-only">
            氏名で検索
          </span>

          <input
            type="search"
            placeholder="氏名で検索"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </label>

        <label>
          <span className="evacuees-sr-only">
            避難所で絞り込み
          </span>

          <select
            value={selectedShelter}
            onChange={(event) =>
              setSelectedShelter(event.target.value)
            }
          >
            <option value="all">
              すべての避難所
            </option>

            {shelters.map((shelter) => (
              <option
                key={shelter.id}
                value={shelter.id}
              >
                {shelter.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span className="evacuees-sr-only">
            配慮の有無で絞り込み
          </span>

          <select
            value={selectedCare}
            onChange={(event) =>
              setSelectedCare(
                event.target.value as CareFilter
              )
            }
          >
            <option value="all">すべての配慮状況</option>
            <option value="required">要配慮</option>
            <option value="none">配慮不要</option>
            <option value="unknown">未入力</option>
          </select>
        </label>

        <label className="evacuees-group-option">
          <input
            type="checkbox"
            checked={groupByHousehold}
            onChange={(event) =>
              setGroupByHousehold(event.target.checked)
            }
          />
          世帯ごとに表示
        </label>

        <span className="evacuees-result-count">
          {data
            ? `${filteredEvacuees.length} 件`
            : "— 件"}
        </span>
      </div>

      <div className="evacuees-table-wrapper">
        <table className="evacuees-table">
          <thead>
            <tr>
              <th scope="col">氏名</th>
              <th scope="col">避難所</th>
              <th scope="col">年齢区分</th>
              <th scope="col">性別</th>
              <th scope="col">入所日時</th>
              <th scope="col">要配慮事項</th>
            </tr>
          </thead>

          {groupByHousehold ? (
            householdGroups.map(([key, members]) => {
              const household = households.get(key);
              const size = household?.size ?? members.length;

              return (
                <tbody key={key}>
                  <tr className="evacuees-household-row">
                    <th scope="rowgroup" colSpan={6}>
                      <span>
                        {household?.representative ??
                          members[0].user.name}
                        さんの世帯
                      </span>

                      <span className="evacuees-household-count">
                        {members.length === size
                          ? `${size} 人`
                          : `表示中 ${members.length} 人 / ${size} 人`}
                      </span>

                      <span className="evacuees-household-shelter">
                        {members[0].shelterName}
                      </span>
                    </th>
                  </tr>

                  {members.map(renderEvacueeRow)}
                </tbody>
              );
            })
          ) : (
            <tbody>
              {filteredEvacuees.map(renderEvacueeRow)}
            </tbody>
          )}
        </table>

        {loading && (
          <p className="evacuees-empty">
            避難者情報を読み込んでいます...
          </p>
        )}

        {!loading && !data && (
          <p className="evacuees-empty">
            避難者情報を取得できていません。
          </p>
        )}

        {!loading &&
          data &&
          filteredEvacuees.length === 0 && (
            <p className="evacuees-empty">
              {shelterEvacuees.length === 0
                ? "現在入所中の避難者はいません。"
                : "条件に該当する避難者がいません。"}
            </p>
          )}
      </div>

      <p className="evacuees-footer-note">
        ※ 避難者情報は10秒間隔で自動更新されます。
        集計カードは選択中の避難所の入所者を対象としています。
      </p>
    </section>
  );
}

export default Hinansya;
