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
  Menu,
  X,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  Leaf,
} from "lucide-react";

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

  const pageTitle = activePage;

  return (
    <div className={`app-shell ${darkMode ? "dark-theme" : ""}`}>
      {sidebarOpen && (
        <div
          className="mobile-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon">
            <Leaf size={25} />
          </div>

          <div className="brand-text">
            <h2>TukCompass</h2>
            <span>ADMINISTRATION</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={21} />
          </button>
        </div>

        <div className="sidebar-divider" />

        <nav className="navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.title}>
              <p className="nav-heading">{group.title}</p>

              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.name;

                return (
                  <button
                    key={item.name}
                    className={`nav-item ${isActive ? "active" : ""}`}
                    onClick={() => {
                      setActivePage(item.name);
                      setSidebarOpen(false);
                    }}
                  >
                    <Icon size={19} strokeWidth={1.9} />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">
              <Leaf size={19} />
            </div>

            <div>
              <strong>TukCompass</strong>
              <p>Campus management made simple.</p>
            </div>
          </div>

          <div className="sidebar-version">
            TukCompass Admin · Version 1.0
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button mobile-menu"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={22} />
            </button>

            <div className="breadcrumb">
              <span>Administration</span>
              <span className="breadcrumb-separator">/</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={17} />
              <input placeholder="Search anything..." />
              <kbd>⌘ K</kbd>
            </div>

            <button
              className="icon-button theme-button"
              onClick={() => setDarkMode(!darkMode)}
              title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              {darkMode ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <button className="icon-button notification-button">
              <Bell size={19} />
              <span className="notification-dot" />
            </button>

            <div className="profile-menu">
              <div className="profile-avatar">A</div>

              <div className="profile-info">
                <strong>Administrator</strong>
                <span>Super Admin</span>
              </div>

              <ChevronDown size={16} />
            </div>
          </div>
        </header>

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

              <span>Coming during the implementation process</span>

              <button onClick={() => setActivePage("Dashboard")}>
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
