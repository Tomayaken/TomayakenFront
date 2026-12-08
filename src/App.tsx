import { useCallback, useEffect, useRef, useState } from "react";
import Dashboard from "./pages/Dashboard";
import ShelterList from "./pages/ShelterList";
import ShelterDetail from "./pages/ShelterDetail";
import SupplyManagement from "./pages/SupplyManagement";
import Hinansya from "./pages/Hinansya";
import DisasterManagement from "./pages/DisasterManagement";
import Sidebar from "./components/Sidebar";
import type { Page } from "./components/Sidebar";
import Header from "./components/Header";
import ActiveDisaster from "./components/ActiveDisaster";
import { getActiveDisaster } from "./services/disasterApi";
import type { Disaster } from "./services/disasterApi";
import type { Shelter } from "./data/mockDashboard";
import "./App.css";

const REFRESH_INTERVAL = 10000;

function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [selectedShelter, setSelectedShelter] =
    useState<Shelter | null>(null);

  const [activeDisaster, setActiveDisaster] =
    useState<Disaster | null>(null);

  const [disasterLoading, setDisasterLoading] = useState(true);
  const [disasterError, setDisasterError] =
    useState<string | null>(null);

  const mountedRef = useRef(false);
  const fetchingRef = useRef(false);
  const generationRef = useRef(0);

  const refreshActiveDisaster = useCallback(
    async (force = false) => {
      if (!mountedRef.current) return;
      if (fetchingRef.current && !force) return;

      const generation = ++generationRef.current;
      fetchingRef.current = true;

      try {
        const result = await getActiveDisaster();

        if (
          !mountedRef.current ||
          generation !== generationRef.current
        ) {
          return;
        }

        setActiveDisaster(result);
        setDisasterError(null);
      } catch (error) {
        if (
          !mountedRef.current ||
          generation !== generationRef.current
        ) {
          return;
        }

        setDisasterError(
          error instanceof Error
            ? error.message
            : "災害情報の取得に失敗しました。"
        );
      } finally {
        if (generation === generationRef.current) {
          fetchingRef.current = false;

          if (mountedRef.current) {
            setDisasterLoading(false);
          }
        }
      }
    },
    []
  );

  useEffect(() => {
    mountedRef.current = true;

    const initialTimer = window.setTimeout(() => {
      void refreshActiveDisaster();
    }, 0);

    const intervalId = window.setInterval(() => {
      void refreshActiveDisaster();
    }, REFRESH_INTERVAL);

    return () => {
      mountedRef.current = false;
      generationRef.current += 1;
      fetchingRef.current = false;

      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [refreshActiveDisaster]);

  const handleNavigate = (nextPage: Page) => {
    setSelectedShelter(null);
    setPage(nextPage);
  };

  return (
    <div className="app-layout">
      <Sidebar
        currentPage={page}
        onNavigate={handleNavigate}
      />

      <main className="app-main">
        <Header />

        <ActiveDisaster
          disaster={activeDisaster}
          loading={disasterLoading}
          error={disasterError}
          onManage={() => handleNavigate("disasters")}
        />

        {page === "dashboard" && <Dashboard />}

        {page === "shelters" &&
          (selectedShelter ? (
            <ShelterDetail
              shelter={selectedShelter}
              onBack={() => setSelectedShelter(null)}
            />
          ) : (
            <ShelterList onSelectShelter={setSelectedShelter} />
          ))}

        {page === "evacuees" && <Hinansya />}

        {page === "supplies" && <SupplyManagement />}

        {page === "disasters" && (
          <DisasterManagement
            activeDisaster={activeDisaster}
            activeLoading={disasterLoading}
            activeError={disasterError}
            onDisasterChanged={() => refreshActiveDisaster(true)}
          />
        )}
      </main>
    </div>
  );
}

export default App;