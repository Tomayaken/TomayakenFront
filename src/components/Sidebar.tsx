import type { IconType } from "react-icons";
import {
  LuBuilding2,
  LuHouse,
  LuPackage,
  LuTriangleAlert,
  LuUsers,
} from "react-icons/lu";
import "./Sidebar.css";

export type Page =
  | "dashboard"
  | "shelters"
  | "evacuees"
  | "supplies"
  | "disasters";

type SidebarProps = {
  currentPage: Page;
  onNavigate: (page: Page) => void;
};

const menuItems: {
  page: Page;
  icon: IconType;
  label: string;
}[] = [
  {
    page: "dashboard",
    icon: LuHouse,
    label: "ダッシュボード",
  },
  {
    page: "shelters",
    icon: LuBuilding2,
    label: "避難所管理",
  },
  {
    page: "evacuees",
    icon: LuUsers,
    label: "避難者管理",
  },
  {
    page: "supplies",
    icon: LuPackage,
    label: "物資管理",
  },
  {
    page: "disasters",
    icon: LuTriangleAlert,
    label: "災害管理",
  },
];

function Sidebar({
  currentPage,
  onNavigate,
}: SidebarProps) {
  return (
    <aside className="app-sidebar">
      <div className="sidebar-brand">
        <h2>避難所管理</h2>
        <p>運営者向け管理画面</p>
      </div>

      <nav
        className="sidebar-navigation"
        aria-label="メインメニュー"
      >
        {menuItems.map((item) => (
          <button
            key={item.page}
            type="button"
            className={`sidebar-menu-button ${
              currentPage === item.page
                ? "sidebar-menu-active"
                : ""
            }`}
            aria-current={
              currentPage === item.page ? "page" : undefined
            }
            onClick={() => onNavigate(item.page)}
          >
            <span
              className="sidebar-menu-icon"
              aria-hidden="true"
            >
              <item.icon />
            </span>

            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-footer">
        避難所運営支援システム
      </div>
    </aside>
  );
}

export default Sidebar;