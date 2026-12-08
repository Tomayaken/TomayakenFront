export type ForecastShelter = {
  id: string;
  name: string;
  declaredCount: number;
  expectedWithinHour: number;
  unknownArrivalCount: number;
  blanketStock: number;
};

export type ShelterDemand = ForecastShelter & {
  requiredBlankets: number;
  shortage: number;
  surplus: number;
  remainingShortage: number;
};

export type TransferProposal = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  quantity: number;
};

export type ForecastResponse = {
  source: "mock" | "api";
  horizonMinutes: number;
  reserveUnknown: boolean;
  shelters: ShelterDemand[];
  transfers: TransferProposal[];
  totalDeclared: number;
  totalExpected: number;
  totalUnknown: number;
  totalShortage: number;
  totalTransferred: number;
  remainingShortage: number;
};

// Backend接続前のデモ用データ
const mockShelters: ForecastShelter[] = [
  {
    id: "demo-a",
    name: "第一小学校",
    declaredCount: 3,
    expectedWithinHour: 3,
    unknownArrivalCount: 0,
    blanketStock: 1,
  },
  {
    id: "demo-b",
    name: "中央公民館",
    declaredCount: 4,
    expectedWithinHour: 2,
    unknownArrivalCount: 2,
    blanketStock: 5,
  },
];

// デモ用の必要量・融通案計算
function calculateMockForecast(
  reserveUnknown: boolean
): ForecastResponse {
  const shelters: ShelterDemand[] = mockShelters.map((shelter) => {
    const requiredBlankets =
      shelter.expectedWithinHour +
      (reserveUnknown ? shelter.unknownArrivalCount : 0);

    const shortage = Math.max(
      0,
      requiredBlankets - shelter.blanketStock
    );

    const surplus = Math.max(
      0,
      shelter.blanketStock - requiredBlankets
    );

    return {
      ...shelter,
      requiredBlankets,
      shortage,
      surplus,
      remainingShortage: shortage,
    };
  });

  const transfers: TransferProposal[] = [];

  const donors = shelters.map((shelter) => ({
    shelter,
    available: shelter.surplus,
  }));

  for (const receiver of shelters) {
    if (receiver.remainingShortage <= 0) continue;

    for (const donor of donors) {
      if (donor.shelter.id === receiver.id) continue;
      if (donor.available <= 0) continue;
      if (receiver.remainingShortage <= 0) break;

      const quantity = Math.min(
        donor.available,
        receiver.remainingShortage
      );

      transfers.push({
        fromId: donor.shelter.id,
        fromName: donor.shelter.name,
        toId: receiver.id,
        toName: receiver.name,
        quantity,
      });

      donor.available -= quantity;
      receiver.remainingShortage -= quantity;
    }
  }

  return {
    source: "mock",
    horizonMinutes: 60,
    reserveUnknown,
    shelters,
    transfers,
    totalDeclared: shelters.reduce(
      (sum, shelter) => sum + shelter.declaredCount,
      0
    ),
    totalExpected: shelters.reduce(
      (sum, shelter) => sum + shelter.expectedWithinHour,
      0
    ),
    totalUnknown: shelters.reduce(
      (sum, shelter) => sum + shelter.unknownArrivalCount,
      0
    ),
    totalShortage: shelters.reduce(
      (sum, shelter) => sum + shelter.shortage,
      0
    ),
    totalTransferred: transfers.reduce(
      (sum, transfer) => sum + transfer.quantity,
      0
    ),
    remainingShortage: shelters.reduce(
      (sum, shelter) => sum + shelter.remainingShortage,
      0
    ),
  };
}

// BackendのAPI仕様確定後に接続処理を追加する
export function getMockForecast(
  reserveUnknown: boolean
): ForecastResponse {
  return calculateMockForecast(reserveUnknown);
}