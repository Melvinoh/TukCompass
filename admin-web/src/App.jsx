import { useEffect, useState } from "react";

import {
    BrowserRouter,
    Routes,
    Route,
    Navigate,
    useNavigate
} from "react-router-dom";

import {
    LayoutDashboard,
    GraduationCap,
    Building2,
    Network,
    BookOpen,
    BookMarked,
    Layers,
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
    Leaf
} from "lucide-react";

import Sidebar from "./components/Sidebar/Sidebar";
import Topbar from "./components/Topbar/Topbar";

import Dashboard from "./pages/Dashboard/Dashboard";
import Login from "./pages/Login/Login";
import AdminSignup from "./pages/AdminSignup/AdminSignup";

import Faculties from "./pages/Faculties/Faculties";
import Schools from "./pages/Schools/Schools";
import Departments from "./pages/Departments/Departments";
import Courses from "./pages/Courses/Courses";
import Classes from "./pages/Classes/Classes";
import Units from "./pages/Units/Units";
import CourseCurriculum from "./pages/CourseCurriculum/CourseCurriculum";
import Timetable from "./pages/Timetable/Timetable";
import PeopleRegistration from "./pages/PeopleRegistration/PeopleRegistration";
import AcademicSettings from "./pages/Settings/Settings";

import Clubs from "./pages/Clubs/Clubs";
import Sports from "./pages/Sports/Sports";

import Events from "./pages/Events/Events";
import Announcements from "./pages/Announcements/Announcements";

import {
    getAdminUser,
    isAdminLoggedIn,
    logoutAdmin
} from "./services/authService";

import "./index.css";

const navigation = [
    {
        title: "OVERVIEW",
        items: [
            {
                name: "Dashboard",
                icon: LayoutDashboard
            }
        ]
    },
    {
        title: "ACADEMIC MANAGEMENT",
        items: [
            {
                name: "Faculties",
                icon: GraduationCap
            },
            {
                name: "Schools",
                icon: Building2
            },
            {
                name: "Departments",
                icon: Network
            },
            {
                name: "Courses",
                icon: BookOpen
            },
            {
                name: "Course Curriculum",
                icon: BookMarked
            },
            {
                name: "Classes",
                icon: Layers
            },
            {
                name: "Units",
                icon: BookMarked
            }
        ]
    },
    {
        title: "PEOPLE MANAGEMENT",
        items: [
            {
                name: "Students",
                icon: Users
            },
            {
                name: "Lecturers",
                icon: UserRound
            },
            {
                name: "Administrators",
                icon: ShieldCheck
            }
        ]
    },
    {
        title: "SCHEDULING",
        items: [
            {
                name: "Timetables",
                icon: CalendarClock
            },
            {
                name: "Academic Calendar",
                icon: CalendarDays
            }
        ]
    },
    {
        title: "CAMPUS LIFE",
        items: [
            {
                name: "Clubs",
                icon: Users
            },
            {
                name: "Sports",
                icon: Trophy
            },
            {
                name: "Events",
                icon: PartyPopper
            },
            {
                name: "Announcements",
                icon: Megaphone
            }
        ]
    },
    {
        title: "SYSTEM",
        items: [
            {
                name: "Permissions",
                icon: ShieldCheck
            },
            {
                name: "Reports",
                icon: BarChart3
            },
            {
                name: "Settings",
                icon: Settings
            }
        ]
    }
];

function ProtectedRoute({ children }) {
    if (!isAdminLoggedIn()) {
        return <Navigate to="/login" replace />;
    }

    return children;
}

function DashboardLayout() {
    const navigate = useNavigate();

    const [activePage, setActivePage] = useState("Dashboard");
    const [sidebarOpen, setSidebarOpen] = useState(false);

    const [darkMode, setDarkMode] = useState(() => {
        return localStorage.getItem("tukcompass-theme") === "dark";
    });

    useEffect(() => {
        localStorage.setItem(
            "tukcompass-theme",
            darkMode ? "dark" : "light"
        );
    }, [darkMode]);

    const handleNavigate = (page) => {
        setActivePage(page);
        setSidebarOpen(false);
    };

    const handleLogout = () => {
        logoutAdmin();
        navigate("/login", { replace: true });
    };

    const renderActivePage = () => {
        switch (activePage) {
            case "Dashboard":
                return <Dashboard />;

            case "Faculties":
                return <Faculties />;

            case "Schools":
                return <Schools />;

            case "Departments":
                return <Departments />;

            case "Courses":
                return <Courses />;

            case "Course Curriculum":
                return <CourseCurriculum />;

            case "Classes":
                return <Classes />;

            case "Units":
                return <Units />;

            case "Settings":
                return <AcademicSettings />;

            case "Timetables":
                return <Timetable />;

            case "Students":
                return <PeopleRegistration role="student" />;

            case "Lecturers":
                return <PeopleRegistration role="lecturer" />;

            case "Administrators":
                return <PeopleRegistration role="admin" />;

            case "Clubs":
                return <Clubs />;

            case "Sports":
                return <Sports />;

            case "Events":
                return <Events />;
            
            case "Announcements":
                return <Announcements />;

            default:
                return (
                    <div className="page-placeholder">
                        <div className="placeholder-icon">
                            <Leaf size={30} />
                        </div>

                        <h2>{activePage}</h2>

                        <p>
                            This management module will be implemented
                            in its own page.
                        </p>

                        <span>
                            Coming during the implementation process
                        </span>

                        <button
                            onClick={() => handleNavigate("Dashboard")}
                        >
                            Return to dashboard
                        </button>
                    </div>
                );
        }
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
                    onToggleTheme={() =>
                        setDarkMode((previous) => !previous)
                    }
                    onLogout={handleLogout}
                    adminUser={getAdminUser()}
                />

                <div className="page-content">
                    {renderActivePage()}
                </div>
            </main>
        </div>
    );
}

function AppRoutes() {
    return (
        <Routes>
            <Route
                path="/"
                element={
                    <Navigate
                        to={
                            isAdminLoggedIn()
                                ? "/dashboard"
                                : "/login"
                        }
                        replace
                    />
                }
            />

            <Route
                path="/login"
                element={<Login />}
            />

            <Route
                path="/admin-signup"
                element={<AdminSignup />}
            />

            <Route
                path="/dashboard"
                element={
                    <ProtectedRoute>
                        <DashboardLayout />
                    </ProtectedRoute>
                }
            />

            <Route
                path="*"
                element={
                    <Navigate
                        to={
                            isAdminLoggedIn()
                                ? "/dashboard"
                                : "/login"
                        }
                        replace
                    />
                }
            />
        </Routes>
    );
}

function App() {
    return (
        <BrowserRouter>
            <AppRoutes />
        </BrowserRouter>
    );
}

export default App;
