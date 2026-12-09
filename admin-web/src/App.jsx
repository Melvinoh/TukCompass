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
  ArrowUpRight,
  Clock3,
  CircleCheck,
  Activity,
  Plus,
  PanelLeftClose,
} from "lucide-react";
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

function Dashboard() {
  const statistics = [
    {
      title: "Total Students",
      value: "—",
      description: "Student records",
      icon: Users,
      color: "green",
    },
    {
      title: "Lecturers",
      value: "—",
      description: "Registered lecturers",
      icon: GraduationCap,
      color: "blue",
    },
    {
      title: "Academic Units",
      value: "—",
      description: "Available units",
      icon: BookOpen,
      color: "purple",
    },
    {
      title: "Departments",
      value: "—",
      description: "Academic departments",
      icon: Network,
      color: "orange",
    },
  ];

  const quickActions = [
    { name: "Register Student", icon: Users },
    { name: "Add Lecturer", icon: GraduationCap },
    { name: "Create Department", icon: Building2 },
    { name: "Create Timetable", icon: CalendarClock },
  ];

  return (
    <>
      <section className="welcome-section">
        <div>
          <div className="welcome-label">
            <span className="welcome-dot" />
            ADMINISTRATION PORTAL
          </div>
          <h1>Welcome to TukCompass</h1>
          <p>
            Manage your institution, academics, people and campus activities
            from one place.
          </p>
          <div className="welcome-date">
            <Clock3 size={15} />
            Your institutional management workspace
          </div>
        </div>

        <div className="welcome-art">
          <div className="art-circle art-circle-one" />
          <div className="art-circle art-circle-two" />
          <div className="art-leaf">
            <Leaf size={85} strokeWidth={1.1} />
          </div>
        </div>
      </section>

      <div className="section-heading">
        <div>
          <h2>Institution overview</h2>
          <p>Key information about your institution</p>
        </div>
        <button className="outline-button">
          <Activity size={16} />
          Overview
        </button>
      </div>

      <section className="statistics-grid">
        {statistics.map((item) => {
          const Icon = item.icon;

          return (
            <div className="stat-card" key={item.title}>
              <div className="stat-top">
                <div className={`stat-icon ${item.color}`}>
                  <Icon size={21} />
                </div>
                <ArrowUpRight size={17} className="stat-arrow" />
              </div>

              <div className="stat-value">{item.value}</div>
              <h3>{item.title}</h3>
              <p>{item.description}</p>
            </div>
          );
        })}
      </section>

      <section className="dashboard-grid">
        <div className="content-card quick-actions-card">
          <div className="card-heading">
            <div>
              <h2>Quick actions</h2>
              <p>Frequently used management tasks</p>
            </div>
            <div className="card-heading-icon">
              <Plus size={19} />
            </div>
          </div>

          <div className="quick-actions-grid">
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <button className="quick-action" key={action.name}>
                  <div className="quick-action-icon">
                    <Icon size={21} />
                  </div>
                  <span>{action.name}</span>
                  <ArrowUpRight size={16} className="quick-arrow" />
                </button>
              );
            })}
          </div>
        </div>

        <div className="content-card system-card">
          <div className="card-heading">
            <div>
              <h2>System status</h2>
              <p>Application setup information</p>
            </div>
            <div className="status-icon">
              <CircleCheck size={20} />
            </div>
          </div>

          <div className="system-status-row">
            <div className="status-indicator" />
            <div>
              <strong>Admin interface</strong>
              <span>Running locally</span>
            </div>
            <span className="status-label">Ready</span>
          </div>

          <div className="system-status-row">
            <div className="status-indicator pending" />
            <div>
              <strong>Backend connection</strong>
              <span>To be configured</span>
            </div>
            <span className="status-label pending-label">Pending</span>
          </div>

          <div className="system-status-row">
            <div className="status-indicator pending" />
            <div>
              <strong>Live dashboard data</strong>
              <span>Awaiting API integration</span>
            </div>
            <span className="status-label pending-label">Pending</span>
          </div>
        </div>
      </section>

      <section className="content-card activity-card">
        <div className="card-heading">
          <div>
            <h2>Recent activities</h2>
            <p>Latest actions across your institution</p>
          </div>
          <button className="text-button">View all</button>
        </div>

        <div className="empty-activity">
          <div className="empty-activity-icon">
            <Clock3 size={25} />
          </div>
          <strong>No activities to display yet</strong>
          <p>
            Recent registrations and administrative actions will appear here
            after connecting the backend.
          </p>
        </div>
      </section>

      <footer className="dashboard-footer">
        <span>© TukCompass Administration</span>
        <span>Designed for modern campus management</span>
      </footer>
    </>
  );
}

export default App;
