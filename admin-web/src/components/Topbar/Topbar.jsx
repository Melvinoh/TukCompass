import {
  Menu,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronDown,
  LogOut,
} from "lucide-react";

import "./Topbar.css";

function Topbar({
  pageTitle,
  onMenuClick,
  darkMode,
  onToggleTheme,
  onLogout,
  adminUser,
}) {
  const fullName = adminUser
    ? `${adminUser.fname || ""} ${adminUser.sname || ""}`.trim()
    : "Administrator";

  const initials = fullName
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="icon-button mobile-menu"
          onClick={onMenuClick}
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
          <input
            type="search"
            placeholder="Search anything..."
            aria-label="Search anything"
          />
          <kbd>⌘ K</kbd>
        </div>

        <button
          className="icon-button theme-button"
          onClick={onToggleTheme}
          title={darkMode ? "Switch to light mode" : "Switch to dark mode"}
          aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
        >
          {darkMode ? <Sun size={19} /> : <Moon size={19} />}
        </button>

        <button
          className="icon-button notification-button"
          aria-label="Notifications"
        >
          <Bell size={19} />
          <span className="notification-dot" />
        </button>

        <div className="profile-menu">
          <div className="profile-avatar">
            {initials || "A"}
          </div>

          <div className="profile-info">
            <strong>{fullName}</strong>
            <span>Administrator</span>
          </div>

          <ChevronDown size={16} />
        </div>

        <button
          className="icon-button logout-button"
          onClick={onLogout}
          title="Sign out"
          aria-label="Sign out"
        >
          <LogOut size={19} />
        </button>
      </div>
    </header>
  );
}

export default Topbar;
