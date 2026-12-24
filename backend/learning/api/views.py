"""The website's API. Every change returns the updated state, so the pages always show what is stored."""
import math
import re
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator, validate_email
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.middleware.csrf import get_token
from rest_framework.authentication import SessionAuthentication
from rest_framework.decorators import api_view, authentication_classes, parser_classes, throttle_classes
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from .. import messaging, payments, services
from ..auth import by_code, find_user
from ..models import (IMAGE_TYPES, VIDEO_TYPES, NOTES_TYPES, Attempt, ContactMessage, Course, Department, Doubt, Enrolment, Lesson, LiveClass, Module, ModuleQuiz,
                      Notification, Order, Question, QuizAttempt, QuizQuestion, Reminder, Review, SavedCourse, StudentNote, Upload, User, WatchRecord, WeeklyTest,
                      normalise_mobile)
from ..models import is_image
from .state import build_state, order_json


class CsrfSession(SessionAuthentication):
    """Session log in, with the CSRF check on every change, including log in and sign up."""
    def authenticate(self, request):
        result = super().authenticate(request)
        if result is None and request.method not in ('GET', 'HEAD', 'OPTIONS'):
            self.enforce_csrf(request)
        return result


class Throttle(SimpleRateThrottle):
    """Limits how often one address can try to log in, sign up or send a message."""
    def get_cache_key(self, request, view):
        return self.cache_format % {'scope': self.scope, 'ident': self.get_ident(request)}


THROTTLES = {name: type(f'{name.title()}Throttle', (Throttle,), {'scope': name}) for name in ('auth', 'contact', 'otp', 'pay', 'verify')}


def api(methods, throttle=None):
    def wrap(fn):
        fn = authentication_classes([CsrfSession])(fn)
        fn = throttle_classes([THROTTLES[throttle]] if throttle else [])(fn)
        return api_view(methods)(fn)
    return wrap


class Problem(Exception):
    def __init__(self, msg, status=400, field=None):
        self.msg, self.status, self.field = msg, status, field


def fail(msg, status=400, field=None):
    raise Problem(msg, status, field)


def handled(fn):
    def run(request, *a, **k):
        try:
            return fn(request, *a, **k)
        except Problem as p:
            body = {'error': p.msg}
            if p.field:
                body['field'] = p.field
            return Response(body, status=p.status)
    run.__name__, run.__doc__ = fn.__name__, fn.__doc__
    return run


def ok(request, **extra):
    return Response({'state': build_state(request), **extra})


def me(request, role=None, locked_ok=False):
    u = request.user
    if not u.is_authenticated or not u.is_active:
        fail('Log in first.', 401)
    if u.must_change_password and not locked_ok:
        fail('Choose your own password first.', 403)
    if role and u.role != role and not (role == 'teacher' and u.is_admin):
        fail(f'This is for {role}s.', 403)
    return u


def get(model, status=404, what='That item', **k):
    try:
        return model.objects.get(**k)
    except (model.DoesNotExist, ValueError):
        fail(f'{what} was not found.', status)


def is_staff_of(u, course):
    return u.is_authenticated and (u.is_admin or course.teacher_id == u.pk)


def enrolment(u, course):
    e = Enrolment.objects.filter(student=u, course=course).first()
    if not e:
        fail('Enrol in this course first.', 403)
    return e


def is_url(v):
    try:
        URLValidator(schemes=['http', 'https'])(v)
        return True
    except ValidationError:
        return False


# ---------------------------------------------------------------- State and accounts

@api(['GET'])
def state(request):
    get_token(request._request)  # sets the CSRF cookie the website sends back with every change
    return Response(build_state(request))


@api(['POST'], throttle='auth')
@handled
def login_view(request):
    who, password = (request.data.get('login') or request.data.get('email') or '').strip(), request.data.get('password') or ''
    user = authenticate(request, username=who, password=password)
    if not user:
        known = find_user(who)
        if known and not known.is_active:
            fail('This account is suspended. Contact support to restore it.', field='login')
        if not known:
            fail('No account uses this email, mobile number or user ID.', field='login')
        fail('The password is not right.', field='password')
    login(request, user)
    request.session.pop('reg', None)
    return ok(request, user=str(user.pk))


@api(['POST'], throttle='auth')
@handled
def demo_login(request):
    if not settings.DEMO_LOGIN:
        fail('Demo accounts are turned off.', 403)
    role = request.data.get('role')
    user = User.objects.filter(role=role, is_active=True, email__endswith='@skillfittraining.test').order_by('date_joined').first()
    if not user:
        fail('There is no demo account for that role. Run: python manage.py seed_demo', 404)
    login(request, user, backend='learning.auth.LoginBackend')
    return ok(request, user=str(user.pk))


def destination(channel, value):
    """Check and tidy an email address or mobile number a visitor wants to verify."""
    if channel == 'email':
        v = (value or '').strip().lower()
        try:
            validate_email(v)
        except ValidationError:
            fail('Enter a valid email address.', field='email')
        if User.objects.filter(email=v).exists():
            fail('An account already uses this email. Log in to buy more courses.', field='email')
        return v
    if channel == 'mobile':
        v = normalise_mobile(value)
        if not re.fullmatch(r'[6-9]\d{9}', v):
            fail('Enter a 10-digit mobile number.', field='mobile')
        if User.objects.filter(mobile=v).exists():
            fail('An account already uses this mobile number. Log in to buy more courses.', field='mobile')
        return v
    fail('Choose email or mobile.')


@api(['POST'], throttle='otp')
@handled
def otp_send(request):
    """Step 1 of registering: send a code to the email address or mobile number."""
    if request.user.is_authenticated:
        fail('You are already logged in.')
    channel = request.data.get('channel')
    to = destination(channel, request.data.get('to'))
    try:
        shown = messaging.send_code(channel, to)
    except messaging.SendError as e:
        fail(str(e), field=channel)
    reg = request.session.get('reg') or {}
    reg.update({channel: to, f'{channel}_ok': False, 'done': False})
    request.session['reg'] = reg
    return ok(request, **({'devCode': shown} if shown else {}))


@api(['POST'], throttle='otp')
@handled
def otp_verify(request):
    """Step 2: check the code that was sent."""
    channel, reg = request.data.get('channel'), request.session.get('reg') or {}
    if channel not in ('email', 'mobile') or not reg.get(channel):
        fail('Send a code first.')
    problem = messaging.check_code(channel, reg[channel], request.data.get('code'))
    if problem:
        fail(problem, field=f'{channel}_code')
    reg[f'{channel}_ok'] = True
    request.session['reg'] = reg
    return ok(request)


@api(['POST'], throttle='otp')
@handled
def register(request):
    """Step 3: with both verified, keep the name. The account itself is made once the first payment is received."""
    reg = request.session.get('reg') or {}
    name = ' '.join((request.data.get('name') or '').split())
    if len(name) < 2:
        fail('Enter your full name, as it should appear on certificates.', field='name')
    if not (reg.get('email_ok') and reg.get('mobile_ok')):
        fail('Verify your email and mobile number first.')
    reg.update(name=name[:120], done=True)
    request.session['reg'] = reg
    return ok(request)


@api(['POST'])
@handled
def register_reset(request):
    request.session.pop('reg', None)
    return ok(request)


@api(['POST'])
def logout_view(request):
    logout(request)
    return ok(request)


@api(['POST'], throttle='auth')
@handled
def set_password(request):
    """Choose a new password. Required the first time a student logs in with the password from the email."""
    u, d = me(request, locked_ok=True), request.data
    new = d.get('password') or ''
    if not u.must_change_password and not u.check_password(d.get('current') or ''):
        fail('Your current password is not right.', field='current')
    if new == settings.DEFAULT_STUDENT_PASSWORD or u.check_password(new):
        fail('Choose a password different from the one you were sent.', field='password')
    try:
        validate_password(new, u)
    except ValidationError as e:
        fail(' '.join(e.messages), field='password')
    u.set_password(new)
    u.must_change_password = False
    u.save()
    update_session_auth_hash(request._request, u)
    return ok(request)


@api(['POST'])
@handled
def profile(request):
    """Name and public details. Email and mobile number are verified, so only an administrator changes them."""
    u, d = me(request), request.data
    name = ' '.join((d.get('name') or '').split())
    if len(name) < 2:
        fail('Enter your full name.', field='name')
    u.name = name[:120]
    if u.is_teacher or u.is_admin:
        u.title, u.bio = (d.get('title') or '')[:120], d.get('bio') or ''
    if 'photo' in d:
        attach(request, u, 'photo', d['photo'], 'photo')
    u.save()
    return ok(request)


# ---------------------------------------------------------------- Students

@api(['POST'])
@handled
def enrol(request, slug):
    """Free courses (price 0) open straight away. Paid ones go through the cart and checkout."""
    u = me(request, 'student')
    c = get(Course, slug=slug, what='The course')
    if Enrolment.objects.filter(student=u, course=c).exists():
        return ok(request)
    if c.status != Course.Status.PUBLISHED:
        fail('This course is not open for enrolment.', 403)
    if c.price > 0:
        fail('Buy this course to enrol: add it to your cart.', 402)
    services.enrol(u, c)
    return ok(request)


# ---------------------------------------------------------------- Cart and payments

def cart_of(request):
    return [s for s in request.session.get('cart', []) if isinstance(s, str)]


@api(['POST'])
@handled
def cart_add(request, slug):
    c = get(Course, slug=slug, status=Course.Status.PUBLISHED, what='The course')
    u = request.user if request.user.is_authenticated else None
    if u and not u.role == User.Role.STUDENT:
        fail('Only student accounts can buy courses.', 403)
    if u and Enrolment.objects.filter(student=u, course=c).exists():
        fail('This course is already in your account.')
    cart = cart_of(request)
    if c.slug not in cart:
        request.session['cart'] = (cart + [c.slug])[-30:]
    return ok(request)


@api(['POST'])
@handled
def cart_remove(request, slug):
    request.session['cart'] = [s for s in cart_of(request) if s != slug]
    return ok(request)


def buyer(request):
    """Who is paying: a logged-in student, or a visitor who verified their email and mobile number."""
    if request.user.is_authenticated:
        u = me(request, 'student')
        return {'user': u, 'name': u.name, 'email': u.email, 'mobile': u.mobile or ''}
    reg = request.session.get('reg') or {}
    if not reg.get('done'):
        fail('Register first: verify your email and mobile number.', 401)
    if User.objects.filter(Q(email=reg['email']) | Q(mobile=reg['mobile'])).exists():
        request.session.pop('reg', None)
        fail('An account already uses this email or mobile number. Log in to continue.', 409)
    return {'user': None, 'name': reg['name'], 'email': reg['email'], 'mobile': reg['mobile']}


@api(['POST'], throttle='pay')
@handled
def checkout(request):
    who = buyer(request)
    courses = list(Course.objects.filter(slug__in=cart_of(request), status=Course.Status.PUBLISHED))
    if who['user']:
        have = set(Enrolment.objects.filter(student=who['user']).values_list('course_id', flat=True))
        courses = [c for c in courses if c.pk not in have]
    if not courses:
        request.session['cart'] = []
        fail('Your cart is empty. Add a course first.')
    with transaction.atomic():
        order = Order.objects.create(user=who['user'], name=who['name'], email=who['email'], mobile=who['mobile'],
                                     amount=sum((c.price for c in courses), Decimal('0')), gateway='free')
        order.courses.set(courses)
    request.session['orders'] = (request.session.get('orders', []) + [order.number])[-20:]
    if order.amount == 0:
        order.status, order.paid_at = Order.Status.PAID, timezone.now()
        order.save(update_fields=['status', 'paid_at'])
        payments.fulfil(order)
        return ok(request, redirect=f'/checkout/done?order={order.number}')
    try:
        url = payments.start(order)
    except payments.PaymentError as e:
        order.status = Order.Status.FAILED
        order.save(update_fields=['status'])
        fail(str(e), 503)
    return ok(request, redirect=url)


def order_result(o):
    return {**order_json(o), 'email': o.email, 'newAccount': o.account_created, 'emailSent': bool(o.email_sent_at)}


@api(['GET'], throttle='pay')
@handled
def order_status(request, number):
    """The result page after paying. Asks the bank again while the payment is still pending."""
    o = Order.objects.filter(number=number).first()
    mine = o and (number in request.session.get('orders', []) or (request.user.is_authenticated and o.user_id == request.user.pk))
    if not mine:
        fail('We could not find this payment.', 404)
    if o.status in (Order.Status.CREATED, Order.Status.PENDING) and o.gateway in ('hdfc', 'test'):
        try:
            o = payments.refresh(o)
        except payments.PaymentError:
            pass  # show what we know; the page asks again
    if o.status == Order.Status.PAID:
        paid = set(o.courses.values_list('slug', flat=True))
        request.session['cart'] = [s for s in cart_of(request) if s not in paid]
        if not request.user.is_authenticated:
            request.session.pop('reg', None)
    return ok(request, order=order_result(o))


@api(['POST'])
@handled
def toggle_saved(request, slug):
    u = me(request)
    c = get(Course, slug=slug, what='The course')
    s, made = SavedCourse.objects.get_or_create(user=u, course=c)
    if not made:
        s.delete()
    return ok(request)


@api(['POST'])
@handled
def toggle_reminder(request, pk):
    u = me(request)
    lc = get(LiveClass, pk=pk, what='The class')
    r, made = Reminder.objects.get_or_create(user=u, live_class=lc)
    if not made:
        r.delete()
    return ok(request)


def lesson_of(course, lesson_id):
    return get(Lesson, pk=lesson_id, module__course=course, what='The lesson')


def certify(e):
    if e.check_complete():
        services.notify([e.student], f'Your certificate for {e.course.title} is ready.', '/student/certificates')


def finish_lesson(e, lesson):
    e.completed_lessons.add(lesson)
    certify(e)


def number(v):
    try:
        x = float(v)
    except (TypeError, ValueError):
        return 0.0
    return x if math.isfinite(x) and x > 0 else 0.0


def merged(ranges, length):
    """Tidy [from, to] pairs: inside the video, in order, with overlapping ones joined."""
    out = []
    for a, b in sorted((min(number(r[0]), length), min(number(r[1]), length)) for r in ranges if isinstance(r, (list, tuple)) and len(r) == 2):
        if b <= a:
            continue
        if out and a <= out[-1][1] + 0.5:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([round(a, 1), round(b, 1)])
    return out


def watch(request, e, lesson):
    """The player reports the parts it has played. The lesson is complete at WATCH_PERCENT. Sending the same parts again is harmless."""
    if not lesson.has_video or lesson.waiting:
        fail('This lesson has no video to watch yet.', 403)
    length = float(lesson.video_seconds or min(number(request.data.get('duration')), 86400))
    ranges = request.data.get('ranges')
    now = timezone.now()
    with transaction.atomic():
        w, _ = WatchRecord.objects.select_for_update().get_or_create(enrolment=e, lesson=lesson, defaults={'updated_at': now})
        if length and isinstance(ranges, list):
            parts = merged([*w.ranges, *ranges[:500]], length)
            seconds = sum(b - a for a, b in parts)
            # Nobody can watch faster than double speed, so a bigger jump is not believed (yet)
            if seconds - w.seconds <= min((now - w.updated_at).total_seconds(), 1800) * 2.1 + 5:
                w.ranges, w.seconds, w.percent, w.updated_at = parts[:500], seconds, min(100, int(seconds / length * 100 + 0.5)), now
        w.position = min(number(request.data.get('at')), length or 0)
        w.save()
    if w.percent >= settings.WATCH_PERCENT and not e.completed_lessons.filter(pk=lesson.pk).exists():
        finish_lesson(e, lesson)
        return ok(request, watched=w.percent, done=True)
    return Response({'watched': w.percent})


@api(['POST'])
@handled
def submit_quiz(request, slug, pk):
    """A try at a module quiz. Passing opens the next module; the right answers are shown only after passing."""
    u = me(request, 'student')
    c = get(Course, slug=slug, what='The course')
    e = enrolment(u, c)
    m = get(Module, pk=pk, course=c, what='The module')
    step = e.steps()[m.pk]
    if not m.has_quiz:
        fail('This module has no quiz.', 404)
    if step['passed']:
        fail('You have already passed this quiz.', 409)
    if not step['ready']:
        fail('Complete every lesson of this module first.', 403)
    raw, n = request.data.get('answers'), m.quiz.questions.count()
    raw = raw if isinstance(raw, list) else []
    answers = [(x if type(x) is int and 0 <= x <= 3 else None) for x in raw[:n]] + [None] * max(0, n - len(raw))
    r = m.quiz.score(answers)
    passed = r['score'] >= m.quiz.pass_marks
    QuizAttempt.objects.create(enrolment=e, module=m, answers=answers, score=r['score'], top=r['top'], passed=passed)
    if passed:
        certify(e)
    return ok(request, result={'right': r['right'], 'count': r['count'], 'score': float(r['score']), 'top': float(r['top']), 'passed': passed})


@api(['POST'])
@handled
def lesson_progress(request, slug):
    u = me(request, 'student')
    c = get(Course, slug=slug, what='The course')
    e = enrolment(u, c)
    lesson = lesson_of(c, request.data.get('lesson'))
    action = request.data.get('action')
    if action in ('open', 'done', 'watch') and not e.steps()[lesson.module_id]['open']:
        fail('Finish the module before this one and pass its quiz first.', 403)
    if action == 'watch':
        return watch(request, e, lesson)
    if action == 'open':
        e.last_lesson = lesson
        e.save(update_fields=['last_lesson'])
    elif action == 'done':
        if lesson.waiting:
            fail('The video of this lesson is not ready yet.', 403)
        if lesson.has_video and not e.completed_lessons.filter(pk=lesson.pk).exists():
            w = e.watched.filter(lesson=lesson).first()
            if not w or w.percent < settings.WATCH_PERCENT:
                fail(f'Watch at least {settings.WATCH_PERCENT}% of the video first. You have watched {w.percent if w else 0}%.', 403)
        finish_lesson(e, lesson)
    elif action == 'undo':
        e.completed_lessons.remove(lesson)
    elif action == 'note':
        StudentNote.objects.update_or_create(enrolment=e, lesson=lesson, defaults={'text': (request.data.get('text') or '')[:20000]})
    else:
        fail('Unknown action.')
    return ok(request)


@api(['POST'])
@handled
def start_test(request, pk):
    u = me(request, 'student')
    t = get(WeeklyTest, pk=pk, what='The test')
    enrolment(u, t.course)
    if not t.is_open():
        fail(f'This test opens on {t.opens_on:%d %b %Y}.', 403)
    a, _ = Attempt.objects.get_or_create(student=u, test=t)
    if a.submitted_at:
        fail('You have already taken this test. Each weekly test can be taken once.', 409)
    return ok(request, started=a.started_at.isoformat())


@api(['POST'])
@handled
def submit_test(request, pk):
    u = me(request, 'student')
    t = get(WeeklyTest, pk=pk, what='The test')
    with transaction.atomic():
        a = Attempt.objects.select_for_update().filter(student=u, test=t).first()
        if not a:
            fail('Start the test first.')
        if a.submitted_at:
            return ok(request, attempt=str(a.pk))  # sent twice: keep the first answers
        n = t.questions.count()
        raw = request.data.get('answers') or []
        if not isinstance(raw, list):
            fail('Answers are not in the right form.')
        answers = [(x if isinstance(x, int) and 0 <= x <= 3 else None) for x in raw[:n]] + [None] * max(0, n - len(raw))
        used = int((timezone.now() - a.started_at).total_seconds())
        a.answers, a.seconds_used, a.submitted_at = answers, min(used, t.minutes * 60), timezone.now()
        a.save()
    return ok(request, attempt=str(a.pk))


@api(['POST'])
@handled
def ask_doubt(request, slug):
    u = me(request, 'student')
    c = get(Course, slug=slug, what='The course')
    enrolment(u, c)
    text = (request.data.get('text') or '').strip()
    if len(text) < 5:
        fail('Write a little more about your doubt.')
    Doubt.objects.create(student=u, course=c, lesson=lesson_of(c, request.data.get('lesson')), text=text[:5000])
    services.notify([c.teacher], f'{u.name} asked a doubt in {c.title}.', '/teach/doubts')
    return ok(request)


@api(['POST'])
@handled
def review(request, slug):
    u = me(request, 'student')
    c = get(Course, slug=slug, what='The course')
    enrolment(u, c)
    try:
        stars = int(request.data.get('stars'))
    except (TypeError, ValueError):
        stars = 0
    if not 1 <= stars <= 5:
        fail('Choose from 1 to 5 stars.')
    Review.objects.update_or_create(student=u, course=c, defaults={'stars': stars, 'text': (request.data.get('text') or '')[:3000], 'created_at': timezone.now()})
    return ok(request)


@api(['POST'])
@handled
def read_inbox(request):
    u = me(request)
    q = Notification.objects.filter(user=u)
    if request.data.get('id'):
        q = q.filter(pk=request.data['id'])
    q.update(read=True)
    return ok(request)


@api(['POST'], throttle='contact')
@handled
def contact(request):
    d = request.data
    name, email, topic, text = [(d.get(k) or '').strip() for k in ('name', 'email', 'topic', 'text')]
    try:
        validate_email(email)
    except ValidationError:
        fail('Enter a valid email address.', field='email')
    if len(name) < 2 or len(text) < 10:
        fail('Write your name and a message of at least 10 characters.')
    ContactMessage.objects.create(name=name[:120], email=email, topic=(topic or 'General')[:120], text=text[:5000])
    return ok(request)


@api(['GET'], throttle='verify')  # IDs are short, so nobody may try a lot of them
@handled
def verify(request, cert):
    """The ID is the student's user ID, so it answers with every certificate they hold. Older certificates have an ID of their own."""
    held = Enrolment.objects.filter(certificate_id__isnull=False).select_related('student', 'course').order_by('-completed_at')
    u = by_code(cert)
    found = list(held.filter(student=u) if u else held.filter(certificate_id=cert.strip().upper()))
    if not found:
        fail('No certificate has this ID.', 404)
    return Response({'id': cert.strip().upper(), 'name': found[0].student.name,
                     'certificates': [{'course': e.course.title, 'courseId': e.course.slug, 'date': e.completed_at.isoformat()} for e in found]})


# ---------------------------------------------------------------- Teachers (administrators can do all of this too)

@api(['POST'])
@parser_classes([MultiPartParser, FormParser])
@handled
def upload(request):
    f, kind = request.FILES.get('file'), request.data.get('kind')
    u = me(request) if kind == 'photo' else me(request, 'teacher')  # everyone may have a profile photo
    if not f or kind not in ('video', 'notes', 'cover', 'photo'):
        fail('Choose a file.')
    ext = f.name.rsplit('.', 1)[-1].lower() if '.' in f.name else ''
    allowed, mb, wrong = {
        'video': (VIDEO_TYPES, settings.MAX_VIDEO_MB, 'Choose a video file, such as MP4 or WebM.'),
        'notes': (NOTES_TYPES, settings.MAX_NOTES_MB, 'Choose a PDF, document, slides, text or image file.'),
        'cover': (IMAGE_TYPES, settings.MAX_COVER_MB, 'Choose a PNG, JPG or WebP picture.'),
        'photo': (IMAGE_TYPES, settings.MAX_COVER_MB, 'Choose a PNG, JPG or WebP picture.'),
    }[kind]
    if ext not in allowed or (kind in ('cover', 'photo') and not is_image(f)):
        fail(wrong)
    if f.size > mb * 1024 * 1024:
        fail(f'Choose a file under {mb} MB.')
    if kind == 'photo' and not u.is_admin:  # drop photos they chose earlier but never saved
        for old in Upload.objects.filter(owner=u, kind='photo'):
            old.file.delete(save=False)
            old.delete()
    up = Upload.objects.create(owner=u, kind=kind, file=f, name=f.name[:200])
    return Response({'upload': up.token, 'id': up.token, 'name': up.name, 'size': f.size, 'type': f.content_type, 'url': request.build_absolute_uri(up.file.url)})


def lines(v):
    return '\n'.join(x.strip() for x in (v or []) if isinstance(x, str) and x.strip())


def attach(request, lesson, field, ref, kind):
    """Keep, replace or remove the file of a lesson, course or teacher, as the form asked."""
    current = getattr(lesson, field)
    if ref is None:
        if current:
            current.delete(save=False)
        return
    if isinstance(ref, dict) and ref.get('upload'):
        up = Upload.objects.filter(token=ref['upload'], kind=kind).first()
        if not up or (up.owner_id != request.user.pk and not request.user.is_admin):
            fail('An uploaded file was not found. Upload it again.')
        if current and current.name != up.file.name:
            current.delete(save=False)
        setattr(lesson, field, up.file.name)
        up.delete()  # the file now belongs to the lesson


def set_video(request, les, url, ref, seconds):
    """Give a lesson its video. A teacher's new video waits for an administrator. Returns True when the video changed."""
    before = (les.video_file.name or '', les.video_url)
    attach(request, les, 'video_file', ref, 'video')
    les.video_url = '' if les.video_file else (url or '').strip()
    seconds = min(int(number(seconds) + 0.5), 86400) or None
    changed = before != (les.video_file.name or '', les.video_url)
    if changed:
        les.video_status = Lesson.VideoStatus.APPROVED if request.user.is_admin else Lesson.VideoStatus.PENDING
        les.video_note, les.video_seconds = '', seconds
        if les.pk:
            WatchRecord.objects.filter(lesson=les).delete()  # parts of the old video
    elif les.has_video and not les.video_seconds:
        les.video_seconds = seconds
    return changed and les.has_video


def check_quiz(d, name):
    """The problem with a quiz that students are about to get, or nothing."""
    each, need, qs = dec(d.get('marks')), dec(d.get('pass')), d.get('questions') or []
    for i, q in enumerate(qs):
        opts = [str(o).strip() for o in (q.get('o') or [])][:4]
        if not str(q.get('q') or '').strip() or len(opts) < 4 or not all(opts):
            fail(f'{name}, quiz question {i + 1}: write the question and all four options.', field='mods')
        if len({o.lower() for o in opts}) < 4:
            fail(f'{name}, quiz question {i + 1}: the four options must be different.', field='mods')
    if each is None or not Decimal('0.25') <= each <= 100:
        fail(f'{name}: give each right answer from 0.25 to 100 marks.', field='mods')
    if need is None or not 0 < need <= each * len(qs):
        fail(f'{name}: the marks needed to pass must be above 0 and no more than the total, {(each * len(qs)).normalize():f}.', field='mods')


def save_quiz(mod, d):
    qs = (d or {}).get('questions') or []
    if not qs:
        ModuleQuiz.objects.filter(module=mod).delete()
        return
    each, need = dec(d.get('marks')), dec(d.get('pass'))
    quiz, _ = ModuleQuiz.objects.update_or_create(module=mod, defaults={
        'marks_each': each if each is not None and Decimal('0.25') <= each <= 100 else Decimal('1'),
        'pass_marks': need if need is not None and 0 < need <= 9999 else Decimal('1')})
    quiz.questions.all().delete()
    for i, q in enumerate(qs[:100]):
        o = [str(x).strip()[:300] for x in (q.get('o') or [])] + [''] * 4
        QuizQuestion.objects.create(quiz=quiz, order=i, text=str(q.get('q') or '').strip(), option_a=o[0], option_b=o[1], option_c=o[2], option_d=o[3],
                                    correct='ABCD'[q['a'] if q.get('a') in (0, 1, 2, 3) else 0], explanation=str(q.get('why') or '').strip())


@api(['POST'])
@handled
def lesson_video(request, pk):
    """Add, replace or remove the video of one lesson, without opening the whole course."""
    u, d = me(request, 'teacher'), request.data
    les = get(Lesson, pk=pk, what='The lesson')
    if not is_staff_of(u, les.course):
        fail('You can only change your own courses.', 403)
    url = (d.get('video') or '').strip()
    if url and not is_url(url):
        fail('The link must start with http:// or https://.', field='video')
    with transaction.atomic():
        changed = set_video(request, les, url, d.get('videoFile'), d.get('seconds'))
        if changed and les.video_seconds:
            les.minutes = max(1, min(math.ceil(les.video_seconds / 60), 600))
        les.save()
    if changed and not u.is_admin:
        services.videos_waiting(les.course, 1)
    return ok(request)


@api(['POST'])
@handled
def save_course(request, slug=None):
    u, d = me(request, 'teacher'), request.data
    c = get(Course, slug=slug, what='The course') if slug else None
    if c and not is_staff_of(u, c):
        fail('You can only change your own courses.', 403)
    send = bool(d.get('send'))
    title = (d.get('title') or '').strip()
    if len(title) < 4:
        fail('Enter a title of at least 4 characters.', field='title')
    dept = Department.objects.filter(slug=d.get('cat')).first()
    if not dept:
        fail('Choose a department.', field='cat')
    modules = d.get('modules') or []
    all_lessons = [l for m in modules for l in (m.get('lessons') or [])]
    # Administrators can also set the price and the status from the editor
    status = d.get('status') if u.is_admin and d.get('status') in Course.Status.values else None
    price = None
    if u.is_admin and d.get('price') not in (None, ''):
        price = dec(d.get('price'))
        if price is None or not Decimal('0') <= price <= Decimal('999999'):
            fail('Enter a price from 0 to 9,99,999 rupees. Use 0 for a free course.', field='price')
    publishing = send or (c and c.status == Course.Status.PUBLISHED) or status == Course.Status.PUBLISHED
    if publishing:
        if len((d.get('blurb') or '').strip()) < 20:
            fail('Describe the course in at least 20 characters.', field='blurb')
        if not lines(d.get('outcomes')):
            fail('Add at least one thing students will learn.', field='out')
        if not all_lessons or any(not (m.get('title') or '').strip() for m in modules) or any(not (l.get('title') or '').strip() or not int(l.get('min') or 0) > 0 for l in all_lessons):
            fail('Every module needs a name, and every lesson needs a title and a length above 0.', field='mods')
        # Every module needs a quiz before the course goes to students. Modules published before quizzes existed may stay without one.
        entering = send or not c or c.status not in (Course.Status.PUBLISHED, Course.Status.UNPUBLISHED)
        for i, m in enumerate(modules):
            was = c.modules.filter(pk=m['id']).first() if c and str(m.get('id', '')).isdigit() else None
            name, quiz = f'Module {i + 1}', m.get('quiz', {} if not was else None)
            if quiz and quiz.get('questions'):
                check_quiz(quiz, name)
            elif entering and not (was and was.has_quiz and 'quiz' not in m) or not was or (was.has_quiz and 'quiz' in m):
                fail(f'{name} needs a quiz with at least one question. Students must pass it to go on.', field='mods')
    if any(l.get('video') and not is_url(l['video']) for l in all_lessons):
        fail('Video links must start with http:// or https://.', field='mods')

    with transaction.atomic():
        if not c:
            teacher = u
            if u.is_admin:
                teacher = User.objects.filter(pk=d.get('teacher'), role=User.Role.TEACHER).first() or fail('Choose a teacher.', field='teacher')
            c = Course(teacher=teacher)
        elif u.is_admin and d.get('teacher') and str(d['teacher']) != str(c.teacher_id):
            c.teacher = User.objects.filter(pk=d['teacher'], role=User.Role.TEACHER).first() or fail('Choose a teacher.', field='teacher')
        old = c.status if c.pk else None
        c.title, c.department = title[:120], dept
        c.level = d.get('level') if d.get('level') in dict(Course.LEVELS) else 'Beginner'
        c.language = d.get('lang') if d.get('lang') in dict(Course.LANGUAGES) else 'English'
        c.blurb, c.outcomes, c.prerequisites = (d.get('blurb') or '').strip(), lines(d.get('outcomes')), lines(d.get('needs'))
        c.cover_color = d.get('color') if re.fullmatch(r'#[0-9a-fA-F]{6}', d.get('color') or '') else c.cover_color
        c.cover_drawing = d.get('motif') or c.cover_drawing
        if 'image' in d:
            attach(request, c, 'cover_image', d.get('image'), 'cover')
        if send and c.status != Course.Status.PUBLISHED:
            c.status, c.admin_note = Course.Status.REVIEW, ''
        if status:
            c.status = status
        if price is not None:
            c.price = price.quantize(Decimal('0.01'))
        c.save()

        keep_modules, new_videos = [], 0
        for mi, m in enumerate(modules):
            mod = Module.objects.filter(pk=m.get('id'), course=c).first() if str(m.get('id', '')).isdigit() else None
            mod = mod or Module(course=c)
            mod.title, mod.order = (m.get('title') or f'Module {mi + 1}').strip()[:120], mi
            mod.save()
            keep_modules.append(mod.pk)
            if 'quiz' in m:
                save_quiz(mod, m['quiz'])
            keep_lessons = []
            for li, l in enumerate(m.get('lessons') or []):
                les = Lesson.objects.filter(pk=l.get('id'), module__course=c).first() if str(l.get('id', '')).isdigit() else None
                les = les or Lesson()
                les.module, les.order = mod, li
                les.title = (l.get('title') or '').strip()[:160] or f'Lesson {li + 1}'
                les.minutes = max(1, min(int(l.get('min') or 1), 600))
                les.notes = l.get('notes') or ''
                new_videos += set_video(request, les, l.get('video'), l.get('videoFile'), l.get('videoSeconds'))
                attach(request, les, 'notes_file', l.get('notesFile'), 'notes')
                les.save()
                keep_lessons.append(les.pk)
            for gone in mod.lessons.exclude(pk__in=keep_lessons):
                gone.video_file.delete(save=False)
                gone.notes_file.delete(save=False)
                gone.delete()
        for gone in Module.objects.filter(course=c).exclude(pk__in=keep_modules):
            for les in gone.lessons.all():
                les.video_file.delete(save=False)
                les.notes_file.delete(save=False)
            gone.delete()
        services.course_status_changed(c, old, c.admin_note)
        if new_videos and not u.is_admin and c.status == old:  # sending for review already tells them
            services.videos_waiting(c, new_videos)
    return ok(request, course=c.slug)


@api(['POST'])
@handled
def delete_course(request, slug):
    u = me(request, 'teacher')
    c = get(Course, slug=slug, what='The course')
    if not is_staff_of(u, c):
        fail('You can only delete your own courses.', 403)
    if c.status != Course.Status.DRAFT and not u.is_admin:
        fail('Only drafts can be deleted. Ask an administrator to remove a published course.', 403)
    for les in c.lessons():
        les.video_file.delete(save=False)
        les.notes_file.delete(save=False)
    c.cover_image.delete(save=False)
    c.delete()
    return ok(request)


def parse_day(v):
    if not v:
        return None
    try:
        return date.fromisoformat(v[:10]) if len(v) == 10 else timezone.localtime(parse_datetime(v)).date()
    except (TypeError, ValueError, AttributeError):
        return None


def dec(v):
    try:
        return Decimal(str(v))
    except (InvalidOperation, TypeError):
        return None


@api(['POST'])
@handled
def save_test(request, pk=None):
    u, d = me(request, 'teacher'), request.data
    t = get(WeeklyTest, pk=pk, what='The test') if pk else None
    c = get(Course, slug=d.get('course'), what='The course')
    if not is_staff_of(u, c) or (t and not is_staff_of(u, t.course)):
        fail('You can only set tests for your own courses.', 403)
    locked = bool(t and t.attempts.filter(submitted_at__isnull=False).exists())
    title = (d.get('title') or '').strip()
    if len(title) < 4:
        fail('Enter a title of at least 4 characters.', field='title')
    try:
        week = int(d.get('week'))
    except (TypeError, ValueError):
        week = 0
    if not 1 <= week <= 52:
        fail('Use a week from 1 to 52.', field='week')
    opens = parse_day(d.get('opens'))
    if not opens:
        fail('Choose the day the test opens.', field='opens')
    published = bool(d.get('published'))
    if not locked:
        try:
            minutes = int(d.get('min'))
        except (TypeError, ValueError):
            minutes = 0
        right, wrong = dec(d.get('right')), dec(d.get('wrong'))
        if not 1 <= minutes <= 180:
            fail('Use 1 to 180 minutes.', field='min')
        if right is None or not Decimal('0') < right <= 100:
            fail('Give more than 0 marks for a right answer.', field='right')
        if wrong is None or wrong > 0 or wrong < -right:
            fail('Use 0, or a negative mark no larger than the mark for a right answer.', field='wrong')
        questions = d.get('questions') or []
        if published:
            if not questions:
                fail('Add at least one question.', field='qs')
            for i, q in enumerate(questions):
                opts = [str(o).strip() for o in (q.get('o') or [])][:4]
                if not str(q.get('q') or '').strip() or len(opts) < 4 or not all(opts):
                    fail('Write the question and all four options.', field=f'q{i}')
                if len({o.lower() for o in opts}) < 4:
                    fail('The four options must be different.', field=f'q{i}')
    if WeeklyTest.objects.filter(course=c, week=week).exclude(pk=t.pk if t else None).exists():
        fail(f'Week {week} of this course already has a test. Choose another week.', field='week')

    with transaction.atomic():
        was = bool(t and t.published)
        t = t or WeeklyTest(course=c)
        t.title, t.week, t.opens_on, t.published = title[:120], week, opens, published or was
        if not locked:
            t.course, t.minutes, t.marks_right, t.marks_wrong = c, minutes, right, wrong
        t.save()
        if not locked:
            t.questions.all().delete()
            for i, q in enumerate(questions):
                o = [str(x).strip()[:300] for x in (q.get('o') or [])] + [''] * 4
                a = q.get('a') if q.get('a') in (0, 1, 2, 3) else 0
                Question.objects.create(test=t, order=i, text=str(q.get('q') or '').strip(), option_a=o[0], option_b=o[1], option_c=o[2], option_d=o[3],
                                        correct='ABCD'[a], explanation=str(q.get('why') or '').strip())
        if t.published and not was:
            services.test_published(t)
    return ok(request, test=str(t.pk))


@api(['POST'])
@handled
def delete_test(request, pk):
    u = me(request, 'teacher')
    t = get(WeeklyTest, pk=pk, what='The test')
    if not is_staff_of(u, t.course):
        fail('You can only delete your own tests.', 403)
    t.delete()
    return ok(request)


@api(['POST'])
@handled
def answer_doubt(request, pk):
    u = me(request, 'teacher')
    dbt = get(Doubt, pk=pk, what='The doubt')
    if not is_staff_of(u, dbt.course):
        fail('You can only answer doubts in your own courses.', 403)
    text = (request.data.get('answer') or '').strip()
    if not text:
        fail('Write an answer.')
    dbt.answer = text[:5000]
    services.doubt_answered(dbt, u)
    dbt.save()
    return ok(request)


@api(['POST'])
@handled
def add_live(request):
    u, d = me(request, 'teacher'), request.data
    c = get(Course, slug=d.get('course'), what='The course')
    if not is_staff_of(u, c) or c.status != Course.Status.PUBLISHED:
        fail('Choose one of your published courses.', 403, 'course')
    start = parse_datetime(d.get('start') or '')
    if not start or start <= timezone.now():
        fail('Choose a time in the future.', field='start')
    try:
        minutes = int(d.get('min'))
    except (TypeError, ValueError):
        minutes = 0
    if minutes < 10:
        fail('Use at least 10 minutes.', field='min')
    link = (d.get('link') or '').strip()
    if link and not is_url(link):
        fail('The link must start with https://.', field='link')
    title = (d.get('title') or '').strip()
    if len(title) < 4:
        fail('Enter a title of at least 4 characters.', field='title')
    offline, city, venue = bool(d.get('offline')), '', ''
    if offline:
        city, venue = (' '.join(str(d.get(k) or '').split()) for k in ('city', 'venue'))
        if not 2 <= len(city) <= 80:
            fail('Enter the area or city.', field='city')
        if not 5 <= len(venue) <= 300:
            fail('Enter the full address, up to 300 characters.', field='venue')
    lc = LiveClass.objects.create(course=c, title=title[:160], starts_at=start, minutes=minutes, link=link, open_to_all=bool(d.get('open')),
                                  offline=offline, city=city, venue=venue)
    services.live_class_added(lc)
    return ok(request)


@api(['POST'])
@handled
def cancel_live(request, pk):
    u = me(request, 'teacher')
    lc = get(LiveClass, pk=pk, what='The class')
    if not is_staff_of(u, lc.course):
        fail('You can only cancel your own classes.', 403)
    if not lc.cancelled:
        lc.cancelled = True
        lc.save(update_fields=['cancelled'])
        services.live_class_cancelled(lc)
    return ok(request)
