import type { components } from "../types/api";
import { apiRequest } from "./apiClient";

export type Disaster = NonNullable<
  components["schemas"]["Disaster"]
>;

type ActiveDisasterResponse =
  components["schemas"]["ActiveDisasterResponse"];

type DisasterItems =
  components["schemas"]["DisasterItems"];

type CreateDisasterRequest =
  components["schemas"]["CreateDisasterRequest"];

export async function getActiveDisaster(): Promise<Disaster | null> {
  const response = await apiRequest<ActiveDisasterResponse>(
    "/disasters/active"
  );

  return response.disaster ?? null;
}

export async function getDisasters(): Promise<Disaster[]> {
  const response = await apiRequest<DisasterItems>(
    "/admin/disasters",
    {},
    true
  );

  return response.items.filter(
    (item): item is Disaster => item != null
  );
}

export async function createDisaster(
  name: string
): Promise<Disaster> {
  const data: CreateDisasterRequest = { name };

  return apiRequest<Disaster>(
    "/admin/disasters",
    {
      method: "POST",
      body: JSON.stringify(data),
    },
    true
  );
}

export async function closeDisaster(
  disasterId: string
): Promise<Disaster> {
  return apiRequest<Disaster>(
    `/admin/disasters/${encodeURIComponent(disasterId)}/close`,
    {
      method: "POST",
    },
    true
  );
}