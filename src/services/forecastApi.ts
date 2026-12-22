import type { components } from "../types/api";
import { apiRequest } from "./apiClient";

export type ArrivalForecastResponse =
  components["schemas"]["ArrivalForecastResponse"];

export type SupplyForecastResponse =
  components["schemas"]["SupplyForecastResponse"];

export function getArrivalForecast(
  signal?: AbortSignal,
): Promise<ArrivalForecastResponse> {
  return apiRequest<ArrivalForecastResponse>(
    "/admin/forecast/arrivals",
    { signal },
    true,
  );
}

export function getSupplyForecast(
  days = 1,
  signal?: AbortSignal,
): Promise<SupplyForecastResponse> {
  return apiRequest<SupplyForecastResponse>(
    `/admin/forecast/supplies?days=${days}`,
    { signal },
    true,
  );
}