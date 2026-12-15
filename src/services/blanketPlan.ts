export type BlanketPlanInput = {
  id: string;
  name: string;
  // 運営者が入力した、これから到着する見込みの人数
  expectedArrivals: number;
  // 未配布の毛布の在庫数
  blanketStock: number;
};

export type ShelterBlanketDemand = BlanketPlanInput & {
  shortage: number;
  surplus: number;
  remainingShortage: number;
};

export type BlanketTransfer = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  quantity: number;
};

export type BlanketPlan = {
  shelters: ShelterBlanketDemand[];
  transfers: BlanketTransfer[];
  totalExpected: number;
  totalShortage: number;
  totalTransferred: number;
  remainingShortage: number;
};

function sum<T>(items: T[], pick: (item: T) => number) {
  return items.reduce((total, item) => total + pick(item), 0);
}

// 今いる人には配布済みとみなし、これから到着する人の分（1人1枚）だけを在庫と比べる
export function calculateBlanketPlan(
  inputs: BlanketPlanInput[]
): BlanketPlan {
  const shelters: ShelterBlanketDemand[] = inputs.map((input) => {
    const shortage = Math.max(0, input.expectedArrivals - input.blanketStock);
    const surplus = Math.max(0, input.blanketStock - input.expectedArrivals);

    return { ...input, shortage, surplus, remainingShortage: shortage };
  });

  // 余剰の多い避難所から順に回し、運ぶ回数を少なくする
  const donors = shelters
    .filter((shelter) => shelter.surplus > 0)
    .map((shelter) => ({ shelter, available: shelter.surplus }))
    .sort((a, b) => b.available - a.available);

  const transfers: BlanketTransfer[] = [];

  for (const receiver of shelters) {
    for (const donor of donors) {
      if (receiver.remainingShortage <= 0) break;
      if (donor.available <= 0) continue;

      const quantity = Math.min(donor.available, receiver.remainingShortage);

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
    shelters,
    transfers,
    totalExpected: sum(shelters, (shelter) => shelter.expectedArrivals),
    totalShortage: sum(shelters, (shelter) => shelter.shortage),
    totalTransferred: sum(transfers, (transfer) => transfer.quantity),
    remainingShortage: sum(shelters, (shelter) => shelter.remainingShortage),
  };
}
