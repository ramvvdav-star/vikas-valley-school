import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ErpAuthProvider } from './context/ErpAuthContext';
import { SiteDataProvider, useSiteData } from './context/SiteDataContext';

import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { AcademicsPage } from './pages/AcademicsPage';
import { AdmissionsPage } from './pages/AdmissionsPage';
import { FacilitiesPage } from './pages/FacilitiesPage';
import { StudentLifePage } from './pages/StudentLifePage';
import { GalleryPage } from './pages/GalleryPage';
import NoticesPage from './pages/NoticesPage';
import EventsPage from './pages/EventsPage';
import NewsPage from './pages/NewsPage';
import DownloadsPage from './pages/DownloadsPage';
import MandatoryDisclosurePage from './pages/MandatoryDisclosurePage';
import ContactPage from './pages/ContactPage';
import CareersPage from './pages/CareersPage';
import FaqsPage from './pages/FaqsPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import AdminPortalPage from './pages/AdminPortalPage';

import PortalLoginPage from './pages/erp/PortalLoginPage';
import AdminErpPage from './pages/erp/AdminErpPage';
import TeacherErpPage from './pages/erp/TeacherErpPage';
import StudentErpPage from './pages/erp/StudentErpPage';
import ParentErpPage from './pages/erp/ParentErpPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function NotFoundPage() {
  const { schoolProfile } = useSiteData();
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center bg-[#F7F5F0]">
      <p className="text-xs font-semibold tracking-wider uppercase text-[#B8862D] mb-2">Page Not Found</p>
      <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#14332B]">
        We couldn&apos;t locate that page.
      </h1>
      <p className="mt-3 text-sm text-[#4A5A54] max-w-md">
        Return to the {schoolProfile.name} homepage or explore Academics, Admissions, and Campus Facilities.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/" className="px-5 py-2.5 bg-[#14332B] text-white text-xs font-semibold rounded-md">
          Return Home
        </Link>
        <Link to="/admissions" className="px-5 py-2.5 border border-[#E4DFD4] bg-white text-[#14332B] text-xs font-semibold rounded-md">
          Admissions
        </Link>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <SiteDataProvider>
      <ErpAuthProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            {/* Unified School ERP Portal Routes (Dedicated Portal Chrome) */}
            <Route path="/portal/login" element={<PortalLoginPage />} />
            <Route path="/portal/admin" element={<AdminErpPage />} />
            <Route path="/portal/teacher" element={<TeacherErpPage />} />
            <Route path="/portal/student" element={<StudentErpPage />} />
            <Route path="/portal/parent" element={<ParentErpPage />} />

            {/* Public Website Routes */}
            <Route
              path="/"
              element={
                <Layout>
                  <HomePage />
                </Layout>
              }
            />
            <Route
              path="/about"
              element={
                <Layout>
                  <AboutPage />
                </Layout>
              }
            />
            <Route
              path="/academics"
              element={
                <Layout>
                  <AcademicsPage />
                </Layout>
              }
            />
            <Route
              path="/admissions"
              element={
                <Layout>
                  <AdmissionsPage />
                </Layout>
              }
            />
            <Route
              path="/facilities"
              element={
                <Layout>
                  <FacilitiesPage />
                </Layout>
              }
            />
            <Route
              path="/facilities/:slug"
              element={
                <Layout>
                  <FacilitiesPage />
                </Layout>
              }
            />
            <Route
              path="/student-life"
              element={
                <Layout>
                  <StudentLifePage />
                </Layout>
              }
            />
            <Route
              path="/gallery"
              element={
                <Layout>
                  <GalleryPage />
                </Layout>
              }
            />
            <Route
              path="/notices"
              element={
                <Layout>
                  <NoticesPage />
                </Layout>
              }
            />
            <Route
              path="/notices/:id"
              element={
                <Layout>
                  <NoticesPage />
                </Layout>
              }
            />
            <Route
              path="/events"
              element={
                <Layout>
                  <EventsPage />
                </Layout>
              }
            />
            <Route
              path="/news"
              element={
                <Layout>
                  <NewsPage />
                </Layout>
              }
            />
            <Route
              path="/downloads"
              element={
                <Layout>
                  <DownloadsPage />
                </Layout>
              }
            />
            <Route
              path="/mandatory-disclosure"
              element={
                <Layout>
                  <MandatoryDisclosurePage />
                </Layout>
              }
            />
            <Route
              path="/contact"
              element={
                <Layout>
                  <ContactPage />
                </Layout>
              }
            />
            <Route
              path="/careers"
              element={
                <Layout>
                  <CareersPage />
                </Layout>
              }
            />
            <Route
              path="/faqs"
              element={
                <Layout>
                  <FaqsPage />
                </Layout>
              }
            />
            <Route
              path="/privacy-policy"
              element={
                <Layout>
                  <PrivacyPolicyPage />
                </Layout>
              }
            />
            <Route
              path="/admin"
              element={
                <Layout>
                  <AdminPortalPage />
                </Layout>
              }
            />
            <Route
              path="*"
              element={
                <Layout>
                  <NotFoundPage />
                </Layout>
              }
            />
          </Routes>
        </BrowserRouter>
      </ErpAuthProvider>
    </SiteDataProvider>
  );
}
