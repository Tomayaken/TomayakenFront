import type { Evacuee, EvacueeData } from "../services/evacueeApi";
import { shelters } from "./mockDashboard";

type MockUser = Pick<
  Evacuee["user"],
  "name" | "gender" | "birthYearMonth" | "ageGroup" | "careNeeds"
> & {
  careNeedsOther?: string;
};

type MockHousehold = {
  shelterIndex: number;
  checkedInAt: string;
  members: MockUser[];
};

// API の接続先がないときに表示する仮データ（世帯単位で入所する）
const households: MockHousehold[] = [
  {
    shelterIndex: 0,
    checkedInAt: "2026-11-24T08:30:00+09:00",
    members: [
      {
        name: "山田太郎",
        gender: "male",
        birthYearMonth: "1958-04",
        ageGroup: "elderly",
        careNeeds: ["nursing_care"],
      },
      {
        name: "山田花子",
        gender: "female",
        birthYearMonth: "1960-09",
        ageGroup: "elderly",
        careNeeds: [],
      },
    ],
  },
  {
    shelterIndex: 0,
    checkedInAt: "2026-11-24T09:15:00+09:00",
    members: [
      {
        name: "佐藤美咲",
        gender: "female",
        birthYearMonth: "1990-02",
        ageGroup: "adult",
        careNeeds: ["pregnancy"],
      },
      {
        name: "佐藤健太",
        gender: "male",
        birthYearMonth: "1988-07",
        ageGroup: "adult",
        careNeeds: [],
      },
      {
        name: "佐藤陽菜",
        gender: "female",
        birthYearMonth: "2025-03",
        ageGroup: "infant",
        careNeeds: ["food_allergy"],
      },
    ],
  },
  {
    shelterIndex: 1,
    checkedInAt: "2026-11-24T10:05:00+09:00",
    members: [
      {
        name: "鈴木一郎",
        gender: "male",
        birthYearMonth: "1951-11",
        ageGroup: "elderly",
        careNeeds: ["mobility", "other"],
        careNeedsOther: "ペースメーカーを使用",
      },
    ],
  },
  {
    shelterIndex: 1,
    checkedInAt: "2026-11-24T10:40:00+09:00",
    members: [
      {
        name: "田中翔",
        gender: "unanswered",
        birthYearMonth: "2007-05",
        ageGroup: "adult",
        careNeeds: null,
      },
    ],
  },
  {
    shelterIndex: 2,
    checkedInAt: "2026-11-24T11:20:00+09:00",
    members: [
      {
        name: "高橋健",
        gender: "male",
        birthYearMonth: "1971-08",
        ageGroup: "adult",
        careNeeds: ["visual"],
      },
      {
        name: "高橋結衣",
        gender: null,
        birthYearMonth: null,
        ageGroup: null,
        careNeeds: null,
      },
      {
        name: "高橋蓮",
        gender: "male",
        birthYearMonth: "2016-12",
        ageGroup: "child",
        careNeeds: [],
      },
    ],
  },
];

export const mockEvacueeData: EvacueeData = {
  evacuees: households.flatMap((household, householdIndex) => {
    const shelter = shelters[household.shelterIndex];
    const householdId = `mock-household-${householdIndex + 1}`;

    return household.members.map((member, memberIndex) => {
      const id = `${householdId}-${memberIndex + 1}`;

      return {
        id: `mock-checkin-${id}`,
        user: {
          ...member,
          id: `mock-user-${id}`,
          householdId,
          careNeedsOther: member.careNeedsOther ?? null,
        },
        checkedInAt: household.checkedInAt,
        checkedOutAt: null,
        shelterId: shelter.id,
        shelterName: shelter.name,
      };
    });
  }),
  shelters: shelters.map((shelter) => ({
    id: shelter.id,
    name: shelter.name,
  })),
  failedShelterNames: [],
};
