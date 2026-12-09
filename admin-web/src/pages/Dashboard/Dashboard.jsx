import {
  Users,
  GraduationCap,
  BookOpen,
  Network,
  CalendarClock,
  ArrowUpRight,
  Clock3,
  CircleCheck,
  Activity,
  Plus,
  Leaf,
} from "lucide-react";

import "./Dashboard.css";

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
    { name: "Create Department", icon: Network },
    { name: "Create Timetable", icon: CalendarClock },
  ];

  return (
    <div className="dashboard-page">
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
    </div>
  );
}

export default Dashboard;
