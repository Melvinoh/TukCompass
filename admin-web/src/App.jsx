import { useState } from "react";

import {
  LayoutDashboard,
  GraduationCap,
  Building2,
  Network,
  BookOpen,
  BookMarked,
  Users,
  UserRound,
  ShieldCheck,
  CalendarDays,
  CalendarClock,
  Trophy,
  PartyPopper,
  Megaphone,
  Settings,
  BarChart3,
  Leaf,
} from "lucide-react";

import Sidebar from "./components/Sidebar/Sidebar";
import Topbar from "./components/Topbar/Topbar";

import Dashboard from "./pages/Dashboard/Dashboard";

import "./index.css";

const navigation = [
  {
    title: "OVERVIEW",
    items: [
      { name: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "ACADEMIC MANAGEMENT",
    items: [
      { name: "Faculties", icon: GraduationCap },
      { name: "Schools", icon: Building2 },
      { name: "Departments", icon: Network },
      { name: "Courses", icon: BookOpen },
      { name: "Units", icon: BookMarked },
    ],
  },
  {
    title: "PEOPLE MANAGEMENT",
    items: [
      { name: "Students", icon: Users },
      { name: "Lecturers", icon: UserRound },
      { name: "Administrators", icon: ShieldCheck },
    ],
  },
  {
    title: "SCHEDULING",
    items: [
      { name: "Timetables", icon: CalendarClock },
      { name: "Academic Calendar", icon: CalendarDays },
    ],
  },
  {
    title: "CAMPUS LIFE",
    items: [
      { name: "Clubs", icon: Users },
      { name: "Sports", icon: Trophy },
      { name: "Events", icon: PartyPopper },
      { name: "Announcements", icon: Megaphone },
    ],
  },
  {
    title: "SYSTEM",
    items: [
      { name: "Permissions", icon: ShieldCheck },
      { name: "Reports", icon: BarChart3 },
      { name: "Settings", icon: Settings },
    ],
  },
];

function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  const handleNavigate = (page) => {
    setActivePage(page);
    setSidebarOpen(false);
  };

  const handleToggleTheme = () => {
    setDarkMode((previousMode) => !previousMode);
  };

  return (
    <div className={`app-shell ${darkMode ? "dark-theme" : ""}`}>
      <Sidebar
        navigation={navigation}
        activePage={activePage}
        onNavigate={handleNavigate}
        sidebarOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="main-area">
        <Topbar
          pageTitle={activePage}
          onMenuClick={() => setSidebarOpen(true)}
          darkMode={darkMode}
          onToggleTheme={handleToggleTheme}
        />

        <div className="page-content">
          {activePage === "Dashboard" ? (
            <Dashboard />
          ) : (
            <div className="page-placeholder">
              <div className="placeholder-icon">
                <Leaf size={30} />
              </div>

              <h2>{activePage}</h2>

              <p>
                This management module will be implemented in its own stage.
              </p>

              <span>
                Coming during the implementation process
              </span>

              <button onClick={() => handleNavigate("Dashboard")}>
                Return to dashboard
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default App;
