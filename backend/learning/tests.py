import io
import json
import re
import urllib.error
from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase, override_settings
from django.utils import timezone

from . import messaging, payments
from .auth import find_user
from .models import (Attempt, Course, Department, Enrolment, Lesson, ModuleQuiz, Notification, Order, OtpCode, QuizQuestion, Review, Upload, User,
                     WeeklyTest)

PW = 'skillfit-demo'


def quiz_body(need=2, n=3):
    """A module quiz as the course editor sends it. The right option is always the second."""
    return {'marks': 1, 'pass': need, 'questions': [{'q': f'Question {i}', 'o': ['w', 'x', 'y', 'z'], 'a': 1, 'why': 'Because'} for i in range(n)]}


class Base(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_demo', verbosity=0)
        cls.admin = User.objects.get(email='admin@skillfittraining.test')
        cls.teacher = User.objects.get(email='teacher@skillfittraining.test')
        cls.student = User.objects.get(email='student@skillfittraining.test')
        cls.boss = User.objects.create_superuser('owner@example.com', PW, name='Platform Owner')  # a super administrator

    def setUp(self):
        self.client = self.client_class(enforce_csrf_checks=True)

    def csrf(self):
        self.client.get('/api/state')
        return self.client.cookies['csrftoken'].value

    def post(self, url, data=None, **kw):
        return self.client.post(url, data or {}, content_type='application/json', HTTP_X_CSRFTOKEN=self.csrf(), **kw)

    def as_(self, user):
        self.client.force_login(user)


class AdminPanel(Base):
    def setUp(self):
        self.client = self.client_class()  # admin forms carry their CSRF token like a browser

    def test_only_administrators_can_open_it(self):
        self.as_(self.teacher)
        self.assertEqual(self.client.get('/manage/').status_code, 302)
        self.as_(self.boss)
        r = self.client.get('/manage/')
        self.assertContains(r, 'Courses waiting for review')
        self.assertContains(r, 'Add a department')

    def test_every_list_and_add_page_opens(self):
        self.as_(self.boss)
        for model in ['department', 'user', 'course', 'module', 'lesson', 'weeklytest', 'attempt', 'enrolment', 'doubt', 'review',
                      'liveclass', 'contactmessage', 'notification', 'upload', 'order']:
            self.assertEqual(self.client.get(f'/manage/learning/{model}/').status_code, 200, model)
        for model in ['department', 'user', 'course', 'module', 'lesson', 'weeklytest', 'enrolment', 'liveclass', 'notification']:
            self.assertEqual(self.client.get(f'/manage/learning/{model}/add/').status_code, 200, model)
        c = Course.objects.get(slug='mechanics-jee')
        for url in [f'/manage/learning/course/{c.pk}/change/', f'/manage/learning/weeklytest/{c.tests.first().pk}/change/',
                    f'/manage/learning/module/{c.modules.first().pk}/change/', f'/manage/learning/user/{self.student.pk}/change/']:
            self.assertEqual(self.client.get(url).status_code, 200, url)

    def test_admin_creates_department_and_course_then_deletes_it(self):
        self.as_(self.boss)
        r = self.client.post('/manage/learning/department/add/', {'name': 'Law', 'slug': 'law', 'description': 'LLB', 'color': '#123456', 'motif': 'ledger', 'order': 9,
                                                                   'courses-TOTAL_FORMS': 0, 'courses-INITIAL_FORMS': 0})
        self.assertEqual(r.status_code, 302, r.content[:2000])
        law = Department.objects.get(slug='law')
        r = self.client.post('/manage/learning/course/add/', {
            'title': 'Contract Law', 'slug': 'contract-law', 'department': law.pk, 'teacher': self.teacher.pk, 'price': '799', 'level': 'Beginner', 'language': 'English',
            'blurb': 'Offer, acceptance and consideration.', 'outcomes': 'Spot a valid contract', 'prerequisites': '', 'cover_color': '#123456',
            'cover_drawing': 'ledger', 'status': 'published', 'admin_note': '', 'rating': 0, 'ratings': 0,
            'modules-TOTAL_FORMS': 1, 'modules-INITIAL_FORMS': 0, 'modules-0-order': 0, 'modules-0-title': 'Basics'})
        self.assertEqual(r.status_code, 302, r.content[:3000])
        c = Course.objects.get(slug='contract-law')
        self.assertEqual((c.department, c.teacher, c.modules.count()), (law, self.teacher, 1))
        # a department with courses cannot be deleted
        self.client.post(f'/manage/learning/department/{law.pk}/delete/', {'post': 'yes'})
        self.assertTrue(Department.objects.filter(pk=law.pk).exists())
        self.client.post(f'/manage/learning/course/{c.pk}/delete/', {'post': 'yes'})
        self.assertFalse(Course.objects.filter(pk=c.pk).exists())
        self.client.post(f'/manage/learning/department/{law.pk}/delete/', {'post': 'yes'})
        self.assertFalse(Department.objects.filter(pk=law.pk).exists())

    def test_publish_action_tells_the_teacher(self):
        self.as_(self.boss)
        c = Course.objects.get(slug='operating-systems')
        self.client.post('/manage/learning/course/', {'action': 'publish', '_selected_action': [c.pk]})
        c.refresh_from_db()
        self.assertEqual(c.status, 'published')
        self.assertTrue(Notification.objects.filter(user=self.teacher, text__contains='Operating Systems is now published').exists())

    def test_teacher_with_courses_cannot_be_deleted(self):
        self.as_(self.boss)
        self.client.post(f'/manage/learning/user/{self.teacher.pk}/delete/', {'post': 'yes'})
        self.assertTrue(User.objects.filter(pk=self.teacher.pk).exists())

    @override_settings(SITE_URL='http://testserver')
    def test_admin_with_a_temporary_password_must_change_it_first(self):
        User.objects.filter(pk=self.boss.pk).update(must_change_password=True)
        self.as_(self.boss)
        r = self.client.get('/manage/learning/course/')
        self.assertEqual((r.status_code, r['Location']), (302, 'http://testserver/set-password'))
        User.objects.filter(pk=self.boss.pk).update(must_change_password=False)
        self.assertEqual(self.client.get('/manage/learning/course/').status_code, 200)

    def test_only_super_administrators_are_staff(self):
        self.assertTrue(self.boss.is_staff and self.boss.is_superuser)
        self.assertFalse(self.admin.is_staff or self.admin.is_superuser)  # an administrator works in the website's admin pages
        self.assertFalse(self.teacher.is_staff or self.student.is_staff)
        self.teacher.is_superuser = True
        self.teacher.save()
        self.assertFalse(self.teacher.is_superuser)  # only administrators can be super administrators

    @override_settings(SITE_URL='http://testserver')
    def test_administrators_are_sent_to_the_website_admin_pages(self):
        self.as_(self.admin)
        r = self.client.get('/manage/learning/course/')
        self.assertEqual((r.status_code, r['Location']), (302, 'http://testserver/admin'))
        self.assertIsNone(self.client.get('/api/state').json()['adminUrl'])
        self.as_(self.boss)
        self.assertEqual(self.client.get('/api/state').json()['adminUrl'], '/manage/')


class Api(Base):
    def test_guest_state_hides_lesson_content_and_answers(self):
        s = self.client.get('/api/state').json()
        self.assertIsNone(s['uid'])
        mech = next(c for c in s['courses'] if c['id'] == 'mechanics-jee')
        self.assertEqual(mech['modules'][0]['lessons'][0]['notes'], '')
        self.assertNotIn('a', s['tests'][0]['questions'][0])
        self.assertFalse(any(c['status'] != 'published' for c in s['courses']))
        self.assertFalse(any('email' in u for u in s['users']))

    def test_csrf_is_required(self):
        r = self.client.post('/api/auth/login', {'email': 'x', 'password': 'y'}, content_type='application/json')
        self.assertEqual(r.status_code, 403)

    def test_login_with_email_mobile_or_user_id(self):
        r = self.post('/api/auth/login', {'login': 'student@skillfittraining.test', 'password': 'nope'})
        self.assertEqual(r.json()['error'], 'The password is not right.')
        r = self.post('/api/auth/login', {'login': 'nobody@example.com', 'password': PW})
        self.assertEqual(r.json()['field'], 'login')
        User.objects.filter(pk=self.student.pk).update(mobile='9876543210')
        self.student.refresh_from_db()
        for who in ['Student@SkillFitTraining.test', '+91 98765 43210', self.student.user_code.lower()]:
            r = self.post('/api/auth/login', {'login': who, 'password': PW})
            self.assertEqual(r.json()['state']['uid'], str(self.student.pk), who)
            self.post('/api/auth/logout')
        self.assertEqual(self.post('/api/auth/signup', {}).status_code, 404)  # no open sign up: students register by paying

    def test_suspended_account_cannot_log_in(self):
        User.objects.filter(pk=self.student.pk).update(is_active=False)
        r = self.post('/api/auth/login', {'email': self.student.email, 'password': PW})
        self.assertIn('suspended', r.json()['error'])

    def test_paid_course_cannot_be_enrolled_without_paying(self):
        self.as_(self.student)
        r = self.post('/api/courses/maths-class-10/enrol')
        self.assertEqual(r.status_code, 402)
        self.assertFalse(Enrolment.objects.filter(student=self.student, course__slug='maths-class-10').exists())

    def test_enrol_progress_and_certificate(self):
        self.as_(self.student)
        Course.objects.filter(slug='maths-class-10').update(price=0)  # a free course opens straight away
        r = self.post('/api/courses/maths-class-10/enrol')
        c = Course.objects.get(slug='maths-class-10')
        self.assertTrue(Enrolment.objects.filter(student=self.student, course=c).exists())
        lesson = c.lessons().first()
        mine = next(x for x in r.json()['state']['courses'] if x['id'] == 'maths-class-10')
        self.assertIn('notes', mine['modules'][0]['lessons'][0])
        for l in c.lessons():
            r = self.post('/api/courses/maths-class-10/progress', {'lesson': l.pk, 'action': 'done'})
        e = Enrolment.objects.get(student=self.student, course=c)
        self.assertTrue(e.certificate_id.startswith('SC-'))
        self.assertEqual(self.client.get('/api/state').json()['learn'][str(self.student.pk)][e.course.slug]['cert'], self.student.user_code)
        both = [e.course.slug, 'python-first-steps']  # the ID is the student's, so it answers with every certificate they hold
        for cert, slugs in ((self.student.user_code, both), ('sf' + self.student.user_code[-6:], both), (e.certificate_id.lower(), [e.course.slug])):
            r = self.client.get(f'/api/certificates/{cert}').json()
            self.assertEqual((r['name'], [c['courseId'] for c in r['certificates']]), (self.student.name, slugs))
        for other in (self.teacher.user_code, self.student.email, 'SFS'):
            self.assertEqual(self.client.get(f'/api/certificates/{other}').status_code, 404)
        self.post('/api/courses/maths-class-10/progress', {'lesson': lesson.pk, 'action': 'note', 'text': 'my note'})
        self.assertEqual(self.client.get('/api/state').json()['learn'][str(self.student.pk)]['maths-class-10']['notes'][str(lesson.pk)], 'my note')

    def test_weekly_test_is_taken_once_and_scored_on_the_server(self):
        self.as_(self.student)
        t = WeeklyTest.objects.get(course__slug='database-systems', week=1)
        self.assertEqual(self.post(f'/api/tests/{t.pk}/submit', {'answers': [0]}).status_code, 400)
        self.post(f'/api/tests/{t.pk}/start')
        r = self.post(f'/api/tests/{t.pk}/submit', {'answers': [0, 2, 1, 0, 1, 1]})
        a = Attempt.objects.get(pk=r.json()['attempt'])
        self.assertEqual(a.result()['score'], Decimal('12'))
        self.assertEqual(self.post(f'/api/tests/{t.pk}/start').status_code, 409)
        s = self.client.get('/api/state').json()
        self.assertIn('a', next(x for x in s['tests'] if x['id'] == str(t.pk))['questions'][0])  # answers shown after taking it

    def test_test_not_open_yet_and_not_enrolled(self):
        self.as_(self.student)
        later = WeeklyTest.objects.get(course__slug='mechanics-jee', week=2)
        self.assertEqual(self.post(f'/api/tests/{later.pk}/start').status_code, 403)
        other = WeeklyTest.objects.get(course__slug='maths-class-10')
        self.assertEqual(self.post(f'/api/tests/{other.pk}/start').json()['error'], 'Enrol in this course first.')

    def test_teacher_uploads_video_and_saves_course(self):
        self.as_(self.teacher)
        r = self.client.post('/api/uploads', {'kind': 'video', 'file': SimpleUploadedFile('intro.mp4', b'\0' * 2000, 'video/mp4')}, HTTP_X_CSRFTOKEN=self.csrf())
        token = r.json()['upload']
        bad = self.client.post('/api/uploads', {'kind': 'video', 'file': SimpleUploadedFile('x.txt', b'x', 'text/plain')}, HTTP_X_CSRFTOKEN=self.csrf())
        self.assertIn('video file', bad.json()['error'])
        s = self.client.get('/api/state').json()
        c = next(x for x in s['courses'] if x['id'] == 'mechanics-jee')
        c['modules'][0]['lessons'][0]['videoFile'] = {'upload': token}
        c['modules'][0]['lessons'][0]['notes'] = 'Read chapter 2.'
        r = self.post('/api/courses/mechanics-jee', c)
        self.assertEqual(r.status_code, 200, r.content)
        l = Lesson.objects.get(pk=c['modules'][0]['lessons'][0]['id'])
        self.assertTrue(l.video_file.name.endswith('.mp4'))
        self.assertEqual(l.notes, 'Read chapter 2.')
        l.video_file.delete()

    def test_teacher_cannot_touch_another_teachers_course(self):
        self.as_(self.teacher)
        s = self.client.get('/api/state').json()
        other = next(x for x in s['courses'] if x['id'] == 'maths-class-10')
        self.assertEqual(self.post('/api/courses/maths-class-10', other).status_code, 403)

    def test_teacher_publishes_a_test_and_students_are_told(self):
        self.as_(self.teacher)
        q = {'q': 'Unit of work?', 'o': ['newton', 'joule', 'watt', 'pascal'], 'a': 1, 'why': ''}
        body = {'title': 'Work and energy', 'course': 'mechanics-jee', 'week': 3, 'opens': timezone.localdate().isoformat(), 'min': 10, 'right': 1, 'wrong': 0, 'published': True, 'questions': [q]}
        r = self.post('/api/tests', {**body, 'week': 1})
        self.assertIn('already has a test', r.json()['error'])
        r = self.post('/api/tests', {**body, 'questions': [{**q, 'o': ['a', 'a', 'b', 'c']}]})
        self.assertEqual(r.json()['error'], 'The four options must be different.')
        r = self.post('/api/tests', body)
        self.assertEqual(r.status_code, 200)
        self.assertTrue(Notification.objects.filter(user=self.student, text__contains='Work and energy').exists())

    def test_taken_test_keeps_its_questions(self):
        self.as_(self.teacher)
        t = WeeklyTest.objects.get(course__slug='mechanics-jee', week=1)
        Attempt.objects.create(student=self.student, test=t, answers=[0] * 6, submitted_at=timezone.now())
        r = self.post(f'/api/tests/{t.pk}', {'title': 'Renamed test', 'course': 'mechanics-jee', 'week': 1, 'opens': timezone.localdate().isoformat(), 'published': True, 'questions': []})
        self.assertEqual(r.status_code, 200, r.content)
        t.refresh_from_db()
        self.assertEqual((t.title, t.questions.count()), ('Renamed test', 6))

    def test_doubt_asked_and_answered(self):
        self.as_(self.student)
        c = Course.objects.get(slug='mechanics-jee')
        self.post('/api/courses/mechanics-jee/doubts', {'lesson': c.lessons().first().pk, 'text': 'Why is the slope the velocity?'})
        d = c.doubts.get(text__startswith='Why is the slope')
        self.as_(self.teacher)
        self.post(f'/api/doubts/{d.pk}/answer', {'answer': 'Because velocity is the rate of change of position.'})
        d.refresh_from_db()
        self.assertEqual(d.answered_by, self.teacher)
        self.assertTrue(Notification.objects.filter(user=self.student, text__contains='answered your doubt').exists())

    def test_live_class_must_be_in_the_future(self):
        self.as_(self.teacher)
        past = (timezone.now() - timedelta(hours=1)).isoformat()
        self.assertEqual(self.post('/api/live', {'title': 'Extra class', 'course': 'mechanics-jee', 'start': past, 'min': 60}).json()['field'], 'start')
        soon = (timezone.now() + timedelta(days=1)).isoformat()
        self.assertEqual(self.post('/api/live', {'title': 'Extra class', 'course': 'mechanics-jee', 'start': soon, 'min': 60}).status_code, 200)

    @override_settings(DEMO_LOGIN=False)
    def test_demo_login_can_be_turned_off(self):
        self.assertEqual(self.post('/api/auth/demo', {'role': 'student'}).status_code, 403)


SMS = []


def fake_sms(mobile, code, text):
    SMS.append((mobile, text))


def code_in(text):
    return re.search(r'\b(\d{6})\b', text).group(1)


@override_settings(SMS_SENDS=True, FAST2SMS_API_KEY='key', FAST2SMS_OTP_ID='77', FAST2SMS_SENDER_ID='SKLFIT', FAST2SMS_MESSAGE_ID='111')
class Fast2Sms(SimpleTestCase):
    def send(self, route, reply=b'{"return": true}'):
        answer = {'side_effect': reply} if isinstance(reply, Exception) else {'return_value': io.BytesIO(reply)}
        with override_settings(FAST2SMS_ROUTE=route), mock.patch('urllib.request.urlopen', **answer) as urlopen:
            messaging.send_sms_code('9812345678', '012345', '012345 is your code')
        req = urlopen.call_args[0][0]
        self.assertEqual(req.get_header('Authorization'), 'key')
        return req

    def test_routes(self):
        req = self.send('otp')
        self.assertEqual((req.method, req.full_url), ('POST', 'https://www.fast2sms.com/dev/otp/send'))
        self.assertEqual(json.loads(req.data), {'mobile': '9812345678', 'otp_id': '77', 'otp': '012345', 'otp_length': 6, 'otp_expiry': 10})
        req = self.send('dlt')
        self.assertEqual(req.get_method(), 'GET')
        self.assertTrue(req.full_url.endswith('/dev/bulkV2?route=dlt&sender_id=SKLFIT&message=111&variables_values=012345&numbers=9812345678'))
        self.assertEqual(json.loads(self.send('q').data), {'route': 'q', 'message': '012345 is your code', 'numbers': '9812345678'})

    def test_refusals_become_send_errors(self):
        refused = urllib.error.HTTPError('u', 400, 'Bad', {}, io.BytesIO(b'{"return": false}'))
        for reply in (b'{"return": false, "message": "Invalid OTP ID"}', b'<html>', refused, TimeoutError()):
            with self.assertLogs('learning.messaging', 'ERROR'), self.assertRaises(messaging.SendError):
                self.send('otp', reply)


@override_settings(PAYMENT_GATEWAY='test', OTP_RESEND_SECONDS=0, DEFAULT_STUDENT_PASSWORD='skill@2026', SITE_URL='http://testserver')
@mock.patch('learning.messaging.send_sms_code', fake_sms)
class Registration(Base):
    """A visitor verifies email and mobile, adds courses, pays, and gets an account and an email with the login details."""

    def register(self, email='asha@example.com', mobile='9812345678', name='Asha Verma'):
        mail.outbox.clear()
        SMS.clear()
        self.assertEqual(self.post('/api/auth/otp/send', {'channel': 'email', 'to': email}).status_code, 200)
        self.assertEqual(self.post('/api/auth/otp/verify', {'channel': 'email', 'code': code_in(mail.outbox[-1].body)}).status_code, 200)
        self.assertEqual(self.post('/api/auth/otp/send', {'channel': 'mobile', 'to': '+91 ' + mobile}).status_code, 200)
        self.assertEqual(SMS[-1][0], mobile)
        r = self.post('/api/auth/otp/verify', {'channel': 'mobile', 'code': code_in(SMS[-1][1])})
        self.assertEqual(r.status_code, 200)
        r = self.post('/api/auth/register', {'name': name})
        self.assertTrue(r.json()['state']['signup']['done'])

    def pay(self, result='success'):
        r = self.post('/api/checkout')
        self.assertEqual(r.status_code, 200, r.content)
        number = r.json()['redirect'].rsplit('/', 1)[-1]
        self.assertEqual(self.client.get(f'/api/payments/test/{number}').status_code, 200)
        r = self.client.post('/api/payments/return', {'order_id': number, 'test_result': result})  # the bank posts here: no CSRF token
        self.assertEqual(r.status_code, 302)
        self.assertTrue(r['Location'].endswith(f'/checkout/done?order={number}'))
        return Order.objects.get(number=number)

    def test_full_journey(self):
        self.assertEqual(self.post('/api/checkout').status_code, 401)  # must register first
        self.register()
        self.post('/api/cart/mechanics-jee/add')
        self.post('/api/cart/maths-class-10/add')
        s = self.post('/api/cart/maths-class-10/add').json()['state']
        self.assertEqual(s['cart'], ['mechanics-jee', 'maths-class-10'])

        mail.outbox.clear()
        o = self.pay()
        self.assertEqual((o.status, o.amount), ('paid', Decimal('1498')))
        user = User.objects.get(email='asha@example.com')
        self.assertEqual((user.role, user.mobile, user.name, user.must_change_password), ('student', '9812345678', 'Asha Verma', True))
        self.assertEqual(set(user.enrolments.values_list('course__slug', flat=True)), {'mechanics-jee', 'maths-class-10'})
        self.assertTrue(o.account_created and o.email_sent_at)
        body = mail.outbox[-1].body
        for part in [user.user_code, '9812345678', 'asha@example.com', 'skill@2026', 'Mechanics for JEE']:
            self.assertIn(part, body)

        r = self.client.get(f'/api/orders/{o.number}').json()
        self.assertEqual((r['order']['status'], r['state']['cart'], r['state']['signup']['done']), ('paid', [], False))

        # first log in: nothing opens until a new password is chosen
        r = self.post('/api/auth/login', {'login': user.user_code, 'password': 'skill@2026'})
        s = r.json()['state']
        self.assertTrue(next(u for u in s['users'] if u['id'] == s['uid'])['mustChange'])
        self.assertEqual(s['courses'], [])
        self.assertEqual(self.post('/api/courses/mechanics-jee/progress', {'lesson': 1, 'action': 'open'}).status_code, 403)
        self.assertEqual(self.post('/api/auth/password', {'password': 'skill@2026'}).json()['field'], 'password')
        self.assertEqual(self.post('/api/auth/password', {'password': 'my-own-secret-77'}).status_code, 200)
        s = self.client.get('/api/state').json()
        mech = next(c for c in s['courses'] if c['id'] == 'mechanics-jee')
        self.assertIn('notes', mech['modules'][0]['lessons'][0])
        self.assertEqual(len(s['orders']), 1)
        self.post('/api/auth/logout')
        self.assertEqual(self.post('/api/auth/login', {'login': '9812345678', 'password': 'my-own-secret-77'}).status_code, 200)

    def test_failed_payment_opens_nothing_and_can_be_retried(self):
        self.register()
        self.post('/api/cart/mechanics-jee/add')
        o = self.pay('fail')
        self.assertEqual(o.status, 'failed')
        self.assertFalse(User.objects.filter(email='asha@example.com').exists())
        self.assertEqual(self.client.get('/api/state').json()['cart'], ['mechanics-jee'])
        self.assertEqual(self.pay().status, 'paid')
        user = User.objects.get(email='asha@example.com')
        self.assertEqual(sorted(user.orders.values_list('status', flat=True)), ['failed', 'paid'])  # both in their purchases

    def test_existing_student_buys_more_courses(self):
        self.as_(self.student)
        self.assertEqual(self.post('/api/cart/mechanics-jee/add').status_code, 400)  # already has it
        self.post('/api/cart/maths-class-10/add')
        mail.outbox.clear()
        o = self.pay()
        self.assertEqual((o.user, o.account_created), (self.student, False))
        self.assertTrue(Enrolment.objects.filter(student=self.student, course__slug='maths-class-10', order=o).exists())
        self.assertIn('Payment received', mail.outbox[-1].subject)
        self.assertNotIn('skill@2026', mail.outbox[-1].body)

    def test_codes_are_checked(self):
        self.assertEqual(self.post('/api/auth/otp/send', {'channel': 'email', 'to': 'student@skillfittraining.test'}).json()['field'], 'email')
        self.assertEqual(self.post('/api/auth/otp/send', {'channel': 'mobile', 'to': '12345'}).json()['field'], 'mobile')
        self.post('/api/auth/otp/send', {'channel': 'email', 'to': 'ravi@example.com'})
        good = code_in(mail.outbox[-1].body)
        bad = '000000' if good != '000000' else '111111'
        for _ in range(4):
            self.assertIn('not right', self.post('/api/auth/otp/verify', {'channel': 'email', 'code': bad}).json()['error'])
        self.assertIn('Too many', self.post('/api/auth/otp/verify', {'channel': 'email', 'code': bad}).json()['error'])
        self.assertEqual(self.post('/api/auth/otp/verify', {'channel': 'email', 'code': good}).status_code, 400)  # locked: send a new one
        self.assertEqual(self.post('/api/auth/register', {'name': 'Ravi'}).status_code, 400)  # not verified
        self.assertEqual(len(OtpCode.objects.get(destination='ravi@example.com').code_hash), 64)  # only a hash is stored

    @override_settings(OTP_RESEND_SECONDS=60)
    def test_codes_cannot_be_sent_again_at_once(self):
        self.post('/api/auth/otp/send', {'channel': 'email', 'to': 'ravi@example.com'})
        self.assertIn('just sent', self.post('/api/auth/otp/send', {'channel': 'email', 'to': 'ravi@example.com'}).json()['error'])

    def test_admin_adds_a_teacher_who_gets_the_default_password(self):
        self.client = self.client_class()
        self.as_(self.boss)
        mail.outbox.clear()
        r = self.client.post('/manage/learning/user/add/', {'name': 'Nisha Rao', 'email': 'Nisha@Example.com', 'mobile': '09876501234', 'role': 'teacher', 'password': ''})
        self.assertEqual(r.status_code, 302, r.content[:3000])
        t = User.objects.get(email='nisha@example.com')
        self.assertEqual((t.role, t.mobile, t.must_change_password), ('teacher', '9876501234', True))
        self.assertTrue(t.check_password('skill@2026'))
        self.assertIn(t.user_code, mail.outbox[-1].body)
        self.assertIn('/manage/learning/order/', self.client.get('/manage/').content.decode())


@override_settings(PAYMENT_GATEWAY='hdfc', HDFC_API_KEY='key', HDFC_MERCHANT_ID='m1', SITE_URL='https://skillfit.example')
class Hdfc(Base):
    """The bank's word, asked server to server, decides. What the browser sends back is never trusted."""

    def order(self):
        o = Order.objects.create(name='Asha', email='asha@example.com', mobile='9812345678', amount=Decimal('499'), gateway='hdfc', status='pending')
        o.courses.set([Course.objects.get(slug='maths-class-10')])
        return o

    def test_session_request(self):
        o = self.order()
        with mock.patch('learning.payments._call', return_value={'payment_links': {'web': 'https://smartgateway.hdfcuat.bank.in/pay/x'}}) as call:
            self.assertEqual(payments.start(o), 'https://smartgateway.hdfcuat.bank.in/pay/x')
        method, path, _, body = call.call_args[0]
        self.assertEqual((method, path, body['order_id'], body['amount'], body['return_url'], body['action']),
                         ('POST', '/session', o.number, '499.00', 'https://skillfit.example/api/payments/return', 'paymentPage'))

    def test_return_with_a_fake_success_changes_nothing(self):
        o = self.order()
        with mock.patch('learning.payments._call', return_value={'order_id': o.number, 'status': 'PENDING_VBV', 'amount': 499}):
            self.client.post('/api/payments/return', {'order_id': o.number, 'status': 'CHARGED', 'test_result': 'success'})
        o.refresh_from_db()
        self.assertEqual(o.status, 'pending')
        self.assertFalse(User.objects.filter(email='asha@example.com').exists())

    def test_charged_for_the_right_amount_opens_the_courses(self):
        o = self.order()
        with mock.patch('learning.payments._call', return_value={'order_id': o.number, 'status': 'CHARGED', 'amount': 499.0, 'txn_id': 't-1', 'payment_method': 'UPI'}):
            self.client.post('/api/payments/webhook', {'content': {'order': {'order_id': o.number}}}, content_type='application/json')
        o.refresh_from_db()
        self.assertEqual((o.status, o.txn_id, o.payment_method), ('paid', 't-1', 'UPI'))
        self.assertTrue(Enrolment.objects.filter(student__email='asha@example.com', course__slug='maths-class-10').exists())

    def test_wrong_amount_is_held_for_an_administrator(self):
        o = self.order()
        with mock.patch('learning.payments._call', return_value={'order_id': o.number, 'status': 'CHARGED', 'amount': 1}):
            payments.refresh(o)
        o.refresh_from_db()
        self.assertEqual(o.status, 'review')
        self.assertFalse(User.objects.filter(email='asha@example.com').exists())
        self.assertTrue(Notification.objects.filter(user=self.admin, text__contains=o.number).exists())


@override_settings(DEFAULT_STUDENT_PASSWORD='skill@2026')
class AdminPages(Base):
    """The website's admin pages: administrators manage everything without the Django panel."""

    def test_only_administrators_can_use_them(self):
        for who in (None, self.student, self.teacher):
            if who:
                self.as_(who)
            r = self.post('/api/admin/departments', {'name': 'Law'})
            self.assertIn(r.status_code, (401, 403), who)
        self.assertFalse(Department.objects.filter(name='Law').exists())
        self.as_(self.student)
        s = self.client.get('/api/state').json()
        self.assertEqual((s['enrolments'], s['allOrders']), ([], []))

    def test_state_has_every_enrolment_and_payment(self):
        o = Order.objects.create(name='Asha', email='asha@example.com', amount=Decimal('499'), gateway='test', status='failed')
        self.as_(self.admin)
        s = self.client.get('/api/state').json()
        self.assertEqual(len(s['enrolments']), Enrolment.objects.count())
        self.assertEqual(s['allOrders'][0]['number'], o.number)
        me = next(u for u in s['users'] if u['id'] == s['uid'])
        self.assertFalse(me['super'])

    def test_departments(self):
        self.as_(self.admin)
        self.assertEqual(self.post('/api/admin/departments', {'name': 'Law', 'note': 'LLB', 'color': 'red'}).json()['field'], 'color')
        self.assertEqual(self.post('/api/admin/departments', {'name': 'Law and Justice', 'note': 'LLB', 'color': '#123456', 'motif': 'ledger'}).status_code, 200)
        d = Department.objects.get(name='Law and Justice')
        self.assertEqual(d.slug, 'law-and-justice')
        self.post(f'/api/admin/departments/{d.slug}', {'name': 'Law', 'note': 'LLB and LLM', 'color': '#654321', 'motif': 'ledger'})
        d.refresh_from_db()
        self.assertEqual((d.name, d.description, d.slug), ('Law', 'LLB and LLM', 'law-and-justice'))
        busy = Course.objects.first().department
        self.assertEqual(self.post(f'/api/admin/departments/{busy.slug}/delete').status_code, 409)
        self.assertEqual(self.post(f'/api/admin/departments/{d.slug}/delete').status_code, 200)
        self.assertFalse(Department.objects.filter(pk=d.pk).exists())

    def test_course_status_price_and_a_course_made_for_a_teacher(self):
        self.as_(self.admin)
        c = Course.objects.get(slug='operating-systems')
        self.post('/api/admin/courses/operating-systems/status', {'status': 'draft', 'note': 'Add more examples.'})
        self.assertTrue(Notification.objects.filter(user=c.teacher, text__contains='Add more examples').exists())
        self.assertEqual(self.post('/api/admin/courses/operating-systems/price', {'price': '-5'}).json()['field'], 'price')
        self.post('/api/admin/courses/operating-systems/price', {'price': '1299.5'})
        c.refresh_from_db()
        self.assertEqual((c.status, c.price), ('draft', Decimal('1299.50')))
        body = {'title': 'Contract Law', 'cat': c.department.slug, 'teacher': str(self.teacher.pk), 'price': '799', 'status': 'published', 'blurb': 'Offer, acceptance and consideration.',
                'outcomes': ['Spot a valid contract'], 'modules': [{'id': 'm1', 'title': 'Basics', 'lessons': [{'id': 'l1', 'title': 'What is a contract', 'min': 10}]}]}
        self.assertIn('needs a quiz', self.post('/api/courses', body).json()['error'])
        body['modules'][0]['quiz'] = quiz_body()
        r = self.post('/api/courses', body)
        self.assertEqual(r.status_code, 200, r.content)
        new = Course.objects.get(slug=r.json()['course'])
        self.assertEqual((new.teacher, new.price, new.status), (self.teacher, Decimal('799'), 'published'))
        self.assertEqual(self.post(f'/api/courses/{new.slug}/delete').status_code, 200)
        self.as_(self.teacher)
        self.assertEqual(self.post('/api/admin/courses/mechanics-jee/price', {'price': 1}).status_code, 403)
        mine = self.client.get('/api/state').json()
        self.post('/api/courses/mechanics-jee', {**next(x for x in mine['courses'] if x['id'] == 'mechanics-jee'), 'price': 1, 'status': 'draft'})
        self.assertEqual(Course.objects.get(slug='mechanics-jee').status, 'published')  # a teacher cannot set the status or price

    def test_enrolments(self):
        self.as_(self.admin)
        self.assertEqual(self.post('/api/admin/enrolments', {'student': self.teacher.user_code, 'course': 'maths-class-10'}).json()['field'], 'student')
        self.assertEqual(self.post('/api/admin/enrolments', {'student': self.student.user_code, 'course': 'maths-class-10'}).status_code, 200)
        e = Enrolment.objects.get(student=self.student, course__slug='maths-class-10')
        self.assertIn('already enrolled', self.post('/api/admin/enrolments', {'student': self.student.email, 'course': 'maths-class-10'}).json()['error'])
        self.assertTrue(Notification.objects.filter(user=self.student, text__contains='You were enrolled').exists())
        self.post(f'/api/admin/enrolments/{e.pk}/delete')
        self.assertFalse(Enrolment.objects.filter(pk=e.pk).exists())

    def test_users_and_teachers(self):
        self.as_(self.admin)
        mail.outbox.clear()
        r = self.post('/api/admin/users', {'name': 'Nisha Rao', 'email': 'Nisha@Example.com', 'mobile': '09876501234', 'role': 'teacher', 'super': True})
        self.assertEqual(r.status_code, 200, r.content)
        t = User.objects.get(email='nisha@example.com')
        self.assertEqual((t.role, t.mobile, t.must_change_password, t.is_superuser), ('teacher', '9876501234', True, False))
        self.assertTrue(t.check_password('skill@2026'))
        self.assertIn(t.user_code, mail.outbox[-1].body)
        self.assertEqual(self.post('/api/admin/users', {'name': 'Again', 'email': 'nisha@example.com'}).json()['field'], 'email')
        self.post(f'/api/admin/users/{t.pk}', {'name': 'Nisha Rao', 'email': 'nisha@example.com', 'mobile': '', 'role': 'teacher', 'title': 'Law', 'bio': 'Ten years'})
        t.refresh_from_db()
        self.assertEqual((t.mobile, t.title), (None, 'Law'))
        self.post(f'/api/admin/users/{t.pk}/active', {'active': False})
        t.refresh_from_db()
        self.assertFalse(t.is_active)
        self.assertEqual(self.post(f'/api/admin/users/{self.admin.pk}/active', {'active': False}).status_code, 400)
        self.assertEqual(self.post(f'/api/admin/users/{self.teacher.pk}', {'name': 'X Y', 'email': self.teacher.email, 'role': 'student'}).json()['field'], 'role')
        self.post(f'/api/admin/users/{self.student.pk}/reset-password')
        self.student.refresh_from_db()
        self.assertTrue(self.student.must_change_password and self.student.check_password('skill@2026'))
        # an administrator cannot take over a super administrator's account
        self.assertEqual(self.post(f'/api/admin/users/{self.boss.pk}/reset-password').status_code, 403)
        self.assertEqual(self.post(f'/api/admin/users/{self.boss.pk}', {'name': 'X Y', 'email': 'me@example.com'}).status_code, 403)
        # only a super administrator makes another one
        self.as_(self.boss)
        self.post(f'/api/admin/users/{self.admin.pk}', {'name': self.admin.name, 'email': self.admin.email, 'role': 'admin', 'super': True})
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_superuser and self.admin.is_staff)

    def test_payments_need_checking_and_messages(self):
        o = Order.objects.create(name='Asha', email='asha@example.com', mobile='9812345678', amount=Decimal('499'), gateway='hdfc', status='review')
        o.courses.set([Course.objects.get(slug='maths-class-10')])
        self.as_(self.admin)
        self.assertEqual(self.post(f'/api/admin/orders/{o.number}/check').status_code, 400)
        self.assertEqual(self.post(f'/api/admin/orders/{o.number}/resend').status_code, 400)
        mail.outbox.clear()
        self.assertEqual(self.post(f'/api/admin/orders/{o.number}/open').status_code, 200)
        o.refresh_from_db()
        self.assertEqual(o.status, 'paid')
        self.assertTrue(Enrolment.objects.filter(student__email='asha@example.com', course__slug='maths-class-10', order=o).exists())
        self.assertIn('skill@2026', mail.outbox[-1].body)
        self.assertEqual(self.post(f'/api/admin/orders/{o.number}/resend').status_code, 200)
        self.assertEqual(self.post(f'/api/admin/orders/{o.number}/open').status_code, 400)  # only once
        from .models import ContactMessage
        m = ContactMessage.objects.create(name='Ravi', email='ravi@example.com', topic='Payment', text='I paid twice, please check.')
        self.post(f'/api/admin/messages/{m.pk}/done', {'done': True})
        m.refresh_from_db()
        self.assertTrue(m.done)

    def test_tests_and_results(self):
        self.as_(self.admin)
        t = WeeklyTest.objects.get(course__slug='mechanics-jee', week=1)
        self.post(f'/api/admin/tests/{t.pk}/publish', {'published': False})
        t.refresh_from_db()
        self.assertFalse(t.published)
        self.post(f'/api/admin/tests/{t.pk}/publish', {'published': True})
        a = Attempt.objects.create(student=self.student, test=t, answers=[0] * 6, submitted_at=timezone.now())
        self.post(f'/api/admin/attempts/{a.pk}/delete')
        self.assertFalse(Attempt.objects.filter(pk=a.pk).exists())
        self.assertTrue(Notification.objects.filter(user=self.student, text__contains='again').exists())


class CoverPicture(Base):
    PNG = b'\x89PNG\r\n\x1a\n' + b'\0' * 200

    def test_teacher_uploads_a_cover_picture(self):
        self.as_(self.teacher)
        up = lambda name, data, kind='cover': self.client.post('/api/uploads', {'kind': kind, 'file': SimpleUploadedFile(name, data, 'image/png')}, HTTP_X_CSRFTOKEN=self.csrf()).json()  # noqa: E731
        self.assertIn('picture', up('page.png', b'<html><script>alert(1)</script></html>')['error'])  # named .png but not a picture
        self.assertIn('picture', up('cover.svg', b'<svg/>')['error'])
        token = up('cover.png', self.PNG)['upload']
        s = self.client.get('/api/state').json()
        c = next(x for x in s['courses'] if x['id'] == 'mechanics-jee')
        self.assertIsNone(c['image'])
        self.assertEqual(self.post('/api/courses/mechanics-jee', {**c, 'image': {'upload': token}}).status_code, 200)
        course = Course.objects.get(slug='mechanics-jee')
        self.assertTrue(course.cover_image.name.endswith('.png'))
        guest = self.client_class().get('/api/state').json()
        self.assertTrue(next(x for x in guest['courses'] if x['id'] == 'mechanics-jee')['image']['url'].endswith('.png'))  # everyone sees the cover
        s = self.client.get('/api/state').json()
        c = next(x for x in s['courses'] if x['id'] == 'mechanics-jee')
        self.post('/api/courses/mechanics-jee', c)  # saved again unchanged: the picture stays
        course.refresh_from_db()
        self.assertTrue(course.cover_image)
        name = course.cover_image.name
        self.post('/api/courses/mechanics-jee', {**c, 'image': None})  # removed
        course.refresh_from_db()
        self.assertFalse(course.cover_image)
        self.assertFalse(course.cover_image.storage.exists(name))


class TeacherPhoto(Base):
    PNG = CoverPicture.PNG

    def upload(self, name='me.png', data=PNG):
        return self.client.post('/api/uploads', {'kind': 'photo', 'file': SimpleUploadedFile(name, data, 'image/png')}, HTTP_X_CSRFTOKEN=self.csrf())

    def shown(self):
        return next(x for x in self.client_class().get('/api/state').json()['users'] if x['id'] == str(self.teacher.pk))['photo']

    def test_teacher_adds_keeps_and_removes_a_photo(self):
        self.as_(self.teacher)
        self.assertIsNone(self.shown())
        self.assertIn('picture', self.upload(data=b'<html></html>').json()['error'])
        me = {'name': self.teacher.name, 'title': 'Physics', 'bio': 'Hello'}
        self.assertEqual(self.post('/api/me', {**me, 'photo': {'upload': self.upload().json()['upload']}}).status_code, 200)
        photo = self.shown()  # visitors see it
        self.assertTrue(photo['url'].endswith('.png'))
        self.post('/api/me', {**me, 'photo': photo})  # saved again unchanged
        self.post('/api/me', me)
        self.assertEqual(self.shown(), photo)
        self.teacher.refresh_from_db()
        name, storage = self.teacher.photo.name, self.teacher.photo.storage
        self.post('/api/me', {**me, 'photo': None})
        self.assertIsNone(self.shown())
        self.assertFalse(storage.exists(name))

    def test_admin_adds_a_photo(self):
        self.as_(self.admin)
        token = self.upload().json()['upload']
        t = {'name': self.teacher.name, 'email': self.teacher.email, 'role': 'teacher'}
        self.assertEqual(self.post(f'/api/admin/users/{self.teacher.pk}', {**t, 'photo': {'upload': token}}).status_code, 200)
        self.assertTrue(self.shown()['url'].endswith('.png'))
        self.teacher.refresh_from_db()
        self.teacher.photo.delete(save=False)

    def test_student_photo_is_only_for_them_and_staff(self):
        def seen(client):
            return next((x['photo'] for x in client.get('/api/state').json()['users'] if x['id'] == str(self.student.pk)), None)
        Review.objects.create(student=self.student, course=Course.objects.filter(status='published').first(), stars=5, text='Good')  # visitors see the name of a reviewer
        self.as_(self.student)
        first = self.upload().json()['upload']
        token = self.upload().json()['upload']
        self.assertFalse(Upload.objects.filter(token=first).exists())  # chosen, then changed before saving
        self.assertEqual(self.post('/api/me', {'name': self.student.name, 'photo': {'upload': token}}).status_code, 200)
        self.assertTrue(seen(self.client)['url'].endswith('.png'))
        visitor = self.client_class()
        self.assertIn(str(self.student.pk), [x['id'] for x in visitor.get('/api/state').json()['users']])
        self.assertIsNone(seen(visitor))
        for who in (self.teacher, self.admin):
            c = self.client_class()
            c.force_login(who)
            self.assertTrue(seen(c))
        r = self.client.post('/api/uploads', {'kind': 'cover', 'file': SimpleUploadedFile('a.png', self.PNG, 'image/png')}, HTTP_X_CSRFTOKEN=self.csrf())
        self.assertEqual(r.status_code, 403)
        self.post('/api/me', {'name': self.student.name, 'photo': None})
        self.assertIsNone(seen(self.client))


class UserIds(Base):
    def test_each_role_has_its_own_kind_of_id(self):
        self.assertRegex(self.student.user_code, r'^SFS\d{6}$')
        self.assertRegex(self.teacher.user_code, r'^SFT\d{6}$')
        self.assertRegex(self.admin.user_code, r'^SF\d{6}$')
        number = self.student.user_code[-6:]
        t = User(email='new@example.com', name='New Teacher', role='teacher')
        with mock.patch('learning.models.secrets.choice', side_effect=[*number, *'000001']):  # a number in use is not given again
            t.save()
        self.assertEqual(t.user_code, 'SFT000001')
        for login in (self.student.user_code, 'sf' + number):  # the ID from before the letters still works
            self.assertEqual(find_user(login), self.student)
        self.assertIsNone(find_user('SF12'))
        t.role = 'student'
        t.save(update_fields=['role'])
        t.refresh_from_db()
        self.assertEqual(t.user_code, 'SFS000001')

    def test_admin_short_name_opens_only_the_chosen_administrator(self):
        self.assertIsNone(find_user('admin'))  # off until it is set
        with override_settings(ADMIN_LOGIN_EMAIL=self.boss.email):
            self.assertEqual(find_user(' Admin '), self.boss)
            self.assertEqual(self.post('/api/auth/login', {'login': 'admin', 'password': 'wrong'}).status_code, 400)
            self.assertEqual(self.post('/api/auth/login', {'login': 'admin', 'password': PW}).status_code, 200)
            self.client.logout()
            r = self.client.post('/manage/login/?next=/manage/', {'username': 'admin', 'password': PW}, HTTP_X_CSRFTOKEN=self.csrf())
            self.assertRedirects(r, '/manage/')
        with override_settings(ADMIN_LOGIN_EMAIL=self.student.email):
            self.assertIsNone(find_user('admin'))  # never a student or teacher


class OfflineClasses(Base):
    BODY = {'title': 'Lab day', 'course': 'mechanics-jee', 'min': 90, 'offline': True, 'city': 'Salt Lake, Kolkata', 'venue': 'Room 4, 12 College Road'}

    def shown(self, client):
        return next(x for x in client.get('/api/state').json()['live'] if x['title'] == 'Lab day')

    def test_an_offline_class_has_a_place(self):
        soon = (timezone.now() + timedelta(days=2)).isoformat()
        self.as_(self.teacher)
        for k in ('city', 'venue'):
            self.assertEqual(self.post('/api/live', {**self.BODY, 'start': soon, k: ''}).json()['field'], k)
        self.assertEqual(self.post('/api/live', {**self.BODY, 'start': soon, 'link': 'https://maps.example.com/x'}).status_code, 200)
        note = Notification.objects.filter(user=self.student).first().text
        self.assertTrue(note.startswith('New offline class: Lab day') and 'Salt Lake' in note)
        enrolled = self.client_class()
        enrolled.force_login(self.student)
        x = self.shown(enrolled)
        self.assertEqual((x['offline'], x['venue'], x['link']), (True, self.BODY['venue'], 'https://maps.example.com/x'))
        x = self.shown(self.client_class())  # a visitor sees the city, not the address
        self.assertEqual((x['city'], x['venue'], x['link']), (self.BODY['city'], '', ''))
        self.post(f"/api/live/{x['id']}/cancel", {})
        self.assertIn('Offline class cancelled', Notification.objects.filter(user=self.student).first().text)

    def test_a_live_class_keeps_no_address(self):
        self.as_(self.teacher)
        r = self.post('/api/live', {**self.BODY, 'offline': False, 'start': (timezone.now() + timedelta(days=2)).isoformat()})
        self.assertEqual(r.status_code, 200)
        x = self.shown(self.client)
        self.assertEqual((x['offline'], x['city'], x['venue']), (False, '', ''))


class ChatAnswers(Base):
    QA = {'question': 'Do you have a hostel?', 'answer': 'No.\nAll classes are online.', 'keywords': 'room, stay', 'button': True}

    def chat(self, client=None):
        return (client or self.client_class()).get('/api/state').json()['chat']

    def test_admin_writes_answers_for_the_chat(self):
        self.as_(self.admin)
        self.assertEqual(self.post('/api/admin/chat', {**self.QA, 'question': ''}).json()['field'], 'question')
        self.assertEqual(self.post('/api/admin/chat', {**self.QA, 'answer': ' '}).json()['field'], 'answer')
        self.assertEqual(self.post('/api/admin/chat', self.QA).status_code, 200)
        self.assertEqual(self.post('/api/admin/chat', {**self.QA, 'question': 'do you have a HOSTEL?'}).json()['field'], 'question')
        x = self.chat()[0]  # visitors get it
        self.assertEqual({k: x[k] for k in self.QA}, self.QA)
        self.assertEqual(self.post(f'/api/admin/chat/{x["id"]}', {**x, 'active': False}).status_code, 200)
        self.assertEqual((self.chat(), len(self.chat(self.client))), ([], 1))  # turned off: only administrators see it
        self.post(f'/api/admin/chat/{x["id"]}/delete')
        self.assertEqual(self.chat(self.client), [])

    def test_others_cannot(self):
        for who in (self.student, self.teacher):
            self.as_(who)
            self.assertEqual(self.post('/api/admin/chat', self.QA).status_code, 403)


class VideoAndQuiz(Base):
    """Teacher uploads, administrator approves, student watches 80% and passes the quiz, then the next module opens."""
    SLUG = 'mechanics-jee'
    URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'

    def setUp(self):
        super().setUp()
        self.c = Course.objects.get(slug=self.SLUG)
        Enrolment.objects.filter(student=self.student, course=self.c).delete()
        self.e = Enrolment.objects.create(student=self.student, course=self.c)
        self.m1, self.m2 = self.c.modules.all()[:2]
        self.l1 = self.m1.lessons.first()
        self.m1.lessons.exclude(pk=self.l1.pk).delete()

    def seen(self, who=None):
        self.as_(who or self.student)
        s = self.client.get('/api/state').json()
        return next(c for c in s['courses'] if c['id'] == self.SLUG), s['learn'].get(str(self.student.pk), {}).get(self.SLUG)

    def progress(self, **d):
        return self.post(f'/api/courses/{self.SLUG}/progress', {'lesson': self.l1.pk, **d})

    def later(self, seconds):
        self.e.watched.update(updated_at=timezone.now() - timedelta(seconds=seconds))

    def quiz(self, module):
        q = ModuleQuiz.objects.create(module=module, pass_marks=2)
        for i in range(3):
            QuizQuestion.objects.create(quiz=q, order=i, text=f'Q{i}', option_a='w', option_b='x', option_c='y', option_d='z', correct='B', explanation='Because')

    def test_the_whole_path(self):
        self.quiz(self.m1)
        self.as_(self.teacher)
        self.assertEqual(self.post(f'/api/lessons/{self.l1.pk}/video', {'video': self.URL, 'seconds': 100}).status_code, 200)
        self.assertTrue(Notification.objects.filter(user=self.admin, link='/admin/videos').exists())
        # not approved: the student sees that it is coming, not the video
        c, _ = self.seen()
        x = c['modules'][0]['lessons'][0]
        self.assertTrue(x['waiting'])
        self.assertEqual((x['video'], x['videoFile']), ('', None))
        self.assertEqual(self.progress(action='done').status_code, 403)
        self.assertEqual(self.post(f'/api/admin/lessons/{self.l1.pk}/video', {'approve': True}).status_code, 403)  # students cannot approve
        self.as_(self.teacher)
        self.assertEqual(self.post(f'/api/admin/lessons/{self.l1.pk}/video', {'approve': True}).status_code, 403)  # nor can the teacher
        self.as_(self.admin)
        self.assertEqual(self.post(f'/api/admin/lessons/{self.l1.pk}/video', {'approve': False}).json()['field'], 'note')
        self.post(f'/api/admin/lessons/{self.l1.pk}/video', {'approve': False, 'note': 'No sound'})
        self.assertTrue(Notification.objects.filter(user=self.teacher, text__contains='No sound').exists())
        self.post(f'/api/admin/lessons/{self.l1.pk}/video', {'approve': True})
        c, mine = self.seen()
        self.assertEqual(c['modules'][0]['lessons'][0]['video'], self.URL)
        # the next module and the quiz are closed
        self.assertFalse(mine['modules'][str(self.m2.pk)]['open'])
        self.assertNotIn('notes', {k for k, v in c['modules'][1]['lessons'][0].items() if v})
        l2 = self.m2.lessons.first()
        self.assertEqual(self.progress(lesson=l2.pk, action='done').status_code, 403)
        self.assertEqual(self.post(f'/api/courses/{self.SLUG}/quiz/{self.m1.pk}', {'answers': [1, 1, 1]}).status_code, 403)
        self.assertEqual(c['modules'][0]['quiz']['questions'], [])
        # watching
        self.assertIn('80%', self.progress(action='done').json()['error'])
        self.progress(action='watch', ranges=[], duration=100)
        self.assertEqual(self.progress(action='watch', ranges=[[0, 100]], duration=100).json()['watched'], 0)  # too fast to be true
        self.later(60)
        self.assertEqual(self.progress(action='watch', ranges=[[0, 40], [30, 50]], duration=1).json()['watched'], 50)  # our own length counts, and overlaps count once
        self.later(60)
        self.assertEqual(self.progress(action='watch', ranges=[[0, 50], [71, 100]], duration=100).json()['watched'], 79)  # the skipped part does not count
        self.assertEqual(self.progress(action='done').status_code, 403)
        r = self.progress(action='watch', ranges=[[69, 72]], duration=100, at=72).json()
        self.assertTrue(r['done'])
        # the quiz: fail, then pass
        c, mine = self.seen()
        self.assertEqual(mine['watched'][str(self.l1.pk)], {'pct': 81, 'at': 72.0})
        self.assertTrue(mine['modules'][str(self.m1.pk)]['ready'])
        self.assertNotIn('a', c['modules'][0]['quiz']['questions'][0])
        r = self.post(f'/api/courses/{self.SLUG}/quiz/{self.m1.pk}', {'answers': [1, 0, 0]}).json()
        self.assertEqual((r['result']['score'], r['result']['passed']), (1, False))
        self.assertNotIn('"why"', json.dumps(r['state']['courses'][0]['modules'][0]))
        self.assertFalse(self.seen()[1]['modules'][str(self.m2.pk)]['open'])
        r = self.post(f'/api/courses/{self.SLUG}/quiz/{self.m1.pk}', {'answers': [1, 1, 0]}).json()
        self.assertTrue(r['result']['passed'])
        c, mine = self.seen()
        self.assertTrue(mine['modules'][str(self.m2.pk)]['open'])
        self.assertEqual(c['modules'][0]['quiz']['questions'][0]['a'], 1)
        self.assertEqual(self.progress(lesson=l2.pk, action='done').status_code, 200)

    def test_certificate_needs_the_last_quiz(self):
        last = self.c.modules.last()
        self.quiz(last)
        for l in self.c.lessons():
            self.as_(self.student)
            self.assertEqual(self.progress(lesson=l.pk, action='done').status_code, 200)
        self.e.refresh_from_db()
        self.assertIsNone(self.e.certificate_id)
        self.assertLess(self.e.progress(), 100)
        self.post(f'/api/courses/{self.SLUG}/quiz/{last.pk}', {'answers': [1, 1, 1]})
        self.e.refresh_from_db()
        self.assertTrue(self.e.certificate_id)
        self.assertEqual(self.e.progress(), 100)
        self.as_(self.admin)
        row = next(x for x in self.client.get('/api/state').json()['enrolments'] if x['uid'] == str(self.student.pk) and x['course'] == self.SLUG)
        self.assertEqual(row['progress'], 100)

    def test_the_editor_saves_quizzes_and_asks_for_them(self):
        self.as_(self.teacher)
        c, _ = self.seen(self.teacher)
        url = f'/api/courses/{self.SLUG}'
        self.assertEqual(self.post(url, c).status_code, 200)  # modules published before quizzes existed may stay
        c['modules'][0]['quiz'] = quiz_body(need=9)
        self.assertIn('no more than the total, 3', self.post(url, c).json()['error'])
        c['modules'][0]['quiz'] = quiz_body()
        c['modules'][0]['lessons'][0].update(video=self.URL, videoSeconds=90.4)
        self.assertEqual(self.post(url, c).status_code, 200)
        self.l1.refresh_from_db()
        self.assertEqual((self.l1.video_status, self.l1.video_seconds), ('pending', 90))
        c, _ = self.seen(self.teacher)
        self.assertEqual(c['modules'][0]['quiz']['pass'], 2)
        self.assertEqual(self.post(url, {**c, 'modules': [{**c['modules'][0], 'quiz': None}, *c['modules'][1:]]}).status_code, 400)  # cannot be taken away
        new = {'id': 'mx', 'title': 'Extra', 'lessons': [{'id': 'lx', 'title': 'More', 'min': 5}]}
        self.assertIn('needs a quiz', self.post(url, {**c, 'modules': [*c['modules'], new]}).json()['error'])
        # saving again keeps an approval; a new link needs a new one
        Lesson.objects.filter(pk=self.l1.pk).update(video_status='approved')
        self.post(url, self.seen(self.teacher)[0])
        self.l1.refresh_from_db()
        self.assertEqual(self.l1.video_status, 'approved')
        self.post(f'/api/lessons/{self.l1.pk}/video', {'video': 'https://vimeo.com/76979871'})
        self.l1.refresh_from_db()
        self.assertEqual(self.l1.video_status, 'pending')
        guest = next(x for x in self.client_class().get('/api/state').json()['courses'] if x['id'] == self.SLUG)
        self.assertEqual((guest['modules'][0]['quiz']['count'], guest['modules'][0]['quiz']['questions']), (3, []))

    def test_a_course_without_quizzes_cannot_be_published(self):
        self.as_(self.admin)
        url = '/api/admin/courses/operating-systems/status'
        self.assertIn('Add a quiz', self.post(url, {'status': 'published'}).json()['error'])
        for m in Course.objects.get(slug='operating-systems').modules.all():
            self.quiz(m)
        self.assertEqual(self.post(url, {'status': 'published'}).status_code, 200)

    def test_other_teachers_cannot_change_the_video(self):
        other = User.objects.filter(role='teacher').exclude(pk=self.c.teacher_id).first()
        self.as_(other)
        self.assertEqual(self.post(f'/api/lessons/{self.l1.pk}/video', {'video': self.URL}).status_code, 403)

    def test_media_answers_range_requests(self):
        from django.test import RequestFactory
        from config.media import media
        up = Upload.objects.create(owner=self.teacher, kind='video', file=SimpleUploadedFile('r.mp4', b'0123456789'), name='r.mp4')
        try:
            r = media(RequestFactory().get('/', headers={'Range': 'bytes=2-4'}), up.file.name)
            self.assertEqual((r.status_code, b''.join(r.streaming_content), r['Content-Range']), (206, b'234', 'bytes 2-4/10'))
            r = media(RequestFactory().get('/'), up.file.name)
            self.assertEqual((r.status_code, b''.join(r.streaming_content)), (200, b'0123456789'))
            r.close()
        finally:
            up.file.delete(save=False)
