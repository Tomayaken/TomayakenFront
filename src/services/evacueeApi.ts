import type { components, paths } from "../types/api";
import { ApiError, apiRequest } from "./apiClient";
import { getShelters } from "./shelterApi";

export type EvacueeUser = components["schemas"]["User"];

export type AdminCheckin = components["schemas"]["AdminCheckin"];

type CheckinListResponse =
  paths["/api/v1/admin/shelters/{shelterId}/checkins"]["get"]["responses"][200]["content"]["application/json"];

export type Evacuee = AdminCheckin & {
  shelterId: string;
  shelterName: string;
};

export type EvacueeShelter = {
  id: string;
  name: string;
};

export type EvacueeData = {
  evacuees: Evacuee[];
  shelters: EvacueeShelter[];
  /** 入所者一覧を取得できなかった避難所の名前 */
  failedShelterNames: string[];
};

// 指定した避難所の入所者一覧を取得
export async function getShelterCheckins(
  shelterId: string
): Promise<AdminCheckin[]> {
  const response = await apiRequest<CheckinListResponse>(
    `/admin/shelters/${encodeURIComponent(shelterId)}/checkins?status=active`,
    {},
    true
  );

  return response.items;
}

// 全避難所の入所者一覧を取得
export async function getEvacueeData(): Promise<EvacueeData> {
  const shelters = await getShelters();

  // 避難所ごとに並列で取得し、一部が失敗しても残りは表示する
  const results = await Promise.allSettled(
    shelters.map((shelter) => getShelterCheckins(shelter.id))
  );

  const evacuees: Evacuee[] = [];
  const failedShelterNames: string[] = [];
  const errors: unknown[] = [];

  results.forEach((result, index) => {
    const shelter = shelters[index];

    if (result.status === "rejected") {
      failedShelterNames.push(shelter.name);
      errors.push(result.reason);
      return;
    }

    for (const checkin of result.value) {
      evacuees.push({
        ...checkin,
        shelterId: shelter.id,
        shelterName: shelter.name,
      });
    }
  });

  // 認証エラーと、すべての避難所で失敗したときは全体の失敗として扱う
  const authError = errors.find(
    (error) =>
      error instanceof ApiError &&
      (error.status === 401 || error.status === 403)
  );

  if (authError) {
    throw authError;
  }

  if (shelters.length > 0 && errors.length === shelters.length) {
    throw errors[0];
  }

  return {
    evacuees,
    shelters: shelters.map((shelter) => ({
      id: shelter.id,
      name: shelter.name,
    })),
    failedShelterNames,
  };
}
