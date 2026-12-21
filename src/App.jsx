import { Route, Routes } from 'react-router-dom'
import { Layout, Need, Shell } from './components/Layout'
import { HomePage } from './pages/home'
import * as P from './pages/public'
import * as A from './pages/account'
import * as L from './pages/learn'
import * as S from './pages/student'
import * as T from './pages/staff'

// Every page and who may open it.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="courses" element={<P.CataloguePage />} />
        <Route path="courses/:id" element={<P.CoursePage />} />
        <Route path="live" element={<P.LivePage />} />
        <Route path="tests" element={<P.TestsPage />} />
        <Route path="plans" element={<P.PlansPage />} />
        <Route path="teachers" element={<P.TeachersPage />} />
        <Route path="teachers/:id" element={<P.TeacherPage />} />
        <Route path="about" element={<P.AboutPage />} />
        <Route path="contact" element={<P.ContactPage />} />
        <Route path="verify" element={<P.VerifyPage />} />
        <Route path="help" element={<P.HelpPage />} />
        <Route path="terms" element={<P.TermsPage />} />
        <Route path="ui-kit" element={<P.UiKitPage />} />
        <Route path="cart" element={<A.CartPage />} />

        <Route element={<Need />}>
          <Route path="live/:id" element={<L.LiveRoom />} />
          <Route path="profile" element={<A.ProfilePage />} />
          <Route path="notifications" element={<A.NotificationsPage />} />
        </Route>

        <Route element={<Need role="student" />}>
          <Route path="checkout" element={<A.CheckoutPage />} />
          <Route path="results/:id" element={<L.ResultPage />} />
          <Route path="certificate/:id" element={<L.CertificatePage />} />
        </Route>

        <Route path="student" element={<Shell role="student" />}>
          <Route index element={<S.StudentHome />} />
          <Route path="courses" element={<S.MyCourses />} />
          <Route path="timetable" element={<S.Timetable />} />
          <Route path="results" element={<S.Results />} />
          <Route path="doubts" element={<S.Doubts />} />
          <Route path="certificates" element={<S.Certificates />} />
          <Route path="saved" element={<S.Saved />} />
          <Route path="orders" element={<S.Orders />} />
        </Route>

        <Route path="teach" element={<Shell role="teacher" />}>
          <Route index element={<T.TeachHome />} />
          <Route path="courses" element={<T.TeachCourses />} />
          <Route path="courses/new" element={<T.CourseEditor />} />
          <Route path="courses/:id" element={<T.CourseEditor />} />
          <Route path="live" element={<T.TeachLive />} />
          <Route path="doubts" element={<T.TeachDoubts />} />
          <Route path="earnings" element={<T.Earnings />} />
        </Route>

        <Route path="admin" element={<Shell role="admin" />}>
          <Route index element={<T.AdminHome />} />
          <Route path="users" element={<T.AdminUsers />} />
          <Route path="courses" element={<T.AdminCourses />} />
          <Route path="orders" element={<T.AdminOrders />} />
          <Route path="coupons" element={<T.AdminCoupons />} />
          <Route path="messages" element={<T.AdminMessages />} />
        </Route>
        <Route path="*" element={<P.NotFound />} />
      </Route>

      <Route element={<Layout bare />}>
        <Route path="login" element={<A.LoginPage />} />
        <Route path="signup" element={<A.SignupPage />} />
        <Route path="forgot" element={<A.ForgotPage />} />
        <Route path="learn/:id" element={<L.LearnPage />} />
        <Route element={<Need role="student" />}><Route path="tests/:id" element={<L.TestPage />} /></Route>
      </Route>
    </Routes>
  )
}
