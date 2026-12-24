import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout, Need, Shell } from './components/Layout'
import { HomePage } from './pages/home'
import * as P from './pages/public'
import * as A from './pages/account'
import * as L from './pages/learn'
import * as S from './pages/student'
import * as T from './pages/staff'
import * as V from './pages/videos'
import * as H from './pages/help'
import * as Shop from './pages/shop'
import * as Ad from './pages/admin'

// Pages that moved (sign up became registration with codes)
const GONE = [['plans', '/courses'], ['signup', '/register'], ['checkout', '/cart'], ['student/orders', '/student/purchases'], ['student/results', '/student/tests'], ['teach/earnings', '/teach'], ['admin/orders', '/admin/payments'], ['admin/coupons', '/admin']]

// Every page and who may open it.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="courses" element={<P.CataloguePage />} />
        <Route path="courses/:id" element={<P.CoursePage />} />
        <Route path="live" element={<P.LivePage key="live" />} />
        <Route path="offline" element={<P.LivePage key="offline" offline />} />
        <Route path="tests" element={<P.TestsPage />} />
        <Route path="teachers" element={<P.TeachersPage />} />
        <Route path="teachers/:id" element={<P.TeacherPage />} />
        <Route path="about" element={<P.AboutPage />} />
        <Route path="contact" element={<P.ContactPage />} />
        <Route path="verify" element={<P.VerifyPage />} />
        <Route path="help" element={<H.HelpPage />} />
        <Route path="terms" element={<P.TermsPage />} />
        <Route path="cart" element={<Shop.CartPage />} />
        <Route path="checkout/done" element={<Shop.CheckoutDonePage />} />

        <Route element={<Need />}>
          <Route path="live/:id" element={<L.LiveRoom />} />
          <Route path="offline/:id" element={<L.LiveRoom />} />
          <Route path="profile" element={<A.ProfilePage />} />
          <Route path="notifications" element={<A.NotificationsPage />} />
        </Route>

        <Route element={<Need role="student" />}>
          <Route path="results/:id" element={<L.ResultPage />} />
          <Route path="certificate/:id" element={<L.CertificatePage />} />
        </Route>

        <Route path="student" element={<Shell role="student" />}>
          <Route index element={<S.StudentHome />} />
          <Route path="courses" element={<S.MyCourses />} />
          <Route path="timetable" element={<S.Timetable />} />
          <Route path="tests" element={<S.WeeklyTests />} />
          <Route path="doubts" element={<S.Doubts />} />
          <Route path="certificates" element={<S.Certificates />} />
          <Route path="saved" element={<S.Saved />} />
          <Route path="purchases" element={<Shop.Purchases />} />
          <Route path="help" element={<H.PanelHelp role="student" />} />
        </Route>

        <Route path="teach" element={<Shell role="teacher" />}>
          <Route index element={<T.TeachHome />} />
          <Route path="courses" element={<T.TeachCourses />} />
          <Route path="courses/new" element={<T.CourseEditor />} />
          <Route path="courses/:id" element={<T.CourseEditor />} />
          <Route path="videos" element={<V.TeachVideos />} />
          <Route path="help" element={<H.PanelHelp role="teacher" />} />
          <Route path="live" element={<T.TeachLive key="live" />} />
          <Route path="offline" element={<T.TeachLive key="offline" offline />} />
          <Route path="doubts" element={<T.TeachDoubts />} />
          <Route path="tests" element={<T.TeachTests />} />
          <Route path="tests/new" element={<T.TestEditor />} />
          <Route path="tests/:id" element={<T.TestEditor />} />
        </Route>

        <Route path="admin" element={<Shell role="admin" />}>
          <Route index element={<Ad.AdminHome />} />
          <Route path="departments" element={<Ad.AdminDepartments />} />
          <Route path="courses" element={<Ad.AdminCourses />} />
          <Route path="courses/new" element={<T.CourseEditor key="new" />} />
          <Route path="courses/:id" element={<T.CourseEditor />} />
          <Route path="tests" element={<T.TeachTests />} />
          <Route path="tests/new" element={<T.TestEditor key="new" />} />
          <Route path="tests/:id" element={<T.TestEditor />} />
          <Route path="videos" element={<V.AdminVideos />} />
          <Route path="enrolments" element={<Ad.AdminEnrolments />} />
          <Route path="payments" element={<Ad.AdminPayments />} />
          <Route path="users" element={<Ad.AdminUsers />} />
          <Route path="doubts" element={<T.TeachDoubts />} />
          <Route path="live" element={<T.TeachLive key="live" />} />
          <Route path="offline" element={<T.TeachLive key="offline" offline />} />
          <Route path="messages" element={<Ad.AdminMessages />} />
          <Route path="chat" element={<Ad.AdminChat />} />
          <Route path="help" element={<H.PanelHelp role="admin" />} />
        </Route>
        {GONE.map(([from, to]) => <Route key={from} path={from} element={<Navigate to={to} replace />} />)}
        <Route path="*" element={<P.NotFound />} />
      </Route>

      <Route element={<Layout bare />}>
        <Route path="login" element={<A.LoginPage />} />
        <Route path="register" element={<A.RegisterPage />} />
        <Route path="set-password" element={<A.SetPasswordPage />} />
        <Route path="forgot" element={<A.ForgotPage />} />
        <Route path="learn/:id" element={<L.LearnPage />} />
        <Route element={<Need role="student" />}><Route path="tests/:id" element={<L.TestPage />} /></Route>
      </Route>
    </Routes>
  )
}
