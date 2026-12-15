import type { components, paths } from "../types/api";
import { apiRequest } from "./apiClient";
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

  const results: Evacuee[][] = [];

  // 同時リクエスト数を抑えるため順番に取得
  for (const shelter of shelters) {
    const checkins = await getShelterCheckins(shelter.id);

    results.push(
      checkins.map((checkin) => ({
        ...checkin,
        shelterId: shelter.id,
        shelterName: shelter.name,
      }))
    );
  }

  return {
    evacuees: results.flat(),
    shelters: shelters.map((shelter) => ({
      id: shelter.id,
      name: shelter.name,
    })),
  };
}