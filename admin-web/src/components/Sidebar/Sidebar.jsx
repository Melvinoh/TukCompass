import {
  X,
  Leaf,
} from "lucide-react";

import "./Sidebar.css";

function Sidebar({
  navigation,
  activePage,
  onNavigate,
  sidebarOpen,
  onClose,
}) {
  return (
    <>
      {sidebarOpen && (
        <div
          className="mobile-overlay"
          onClick={onClose}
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
            onClick={onClose}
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
                    onClick={() => onNavigate(item.name)}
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
    </>
  );
}

export default Sidebar;
