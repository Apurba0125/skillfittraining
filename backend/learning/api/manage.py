"""The website's admin pages (/admin). Administrators manage the platform here without the Django panel.

Courses, weekly tests, doubts and live classes use the same endpoints as teachers (administrators may change any course);
this file has what only administrators do.
"""
import re
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.utils.text import slugify

from .. import messaging, payments, services
from ..auth import find_user
from ..models import MOTIF_CHOICES, Attempt, ChatAnswer, ContactMessage, Course, Department, Enrolment, Lesson, Order, Review, User, WeeklyTest, normalise_mobile
from .views import api, attach, fail, get, handled, me, number, ok

COLOR = re.compile(r'#[0-9a-fA-F]{6}')


def boss(request):
    return me(request, 'admin')


def text(d, key, most):
    return ' '.join(str(d.get(key) or '').split())[:most]


# ---------------------------------------------------------------- Departments

def fill_department(dept, d):
    name = text(d, 'name', 80)
    if len(name) < 2:
        fail('Enter a name.', field='name')
    if Department.objects.filter(name__iexact=name).exclude(pk=dept.pk).exists():
        fail('Another department has this name.', field='name')
    color = (d.get('color') or dept.color or '#3f8fd9').strip()
    if not COLOR.fullmatch(color):
        fail('Choose a colour such as #3f8fd9.', field='color')
    motif = d.get('motif') or dept.motif or 'code'
    if motif not in dict(MOTIF_CHOICES):
        fail('Choose a drawing.', field='motif')
    dept.name, dept.description, dept.color, dept.motif = name, text(d, 'note', 160), color, motif
    if not dept.pk:
        base = slugify(name)[:70] or 'department'
        slug, n = base, 2
        while Department.objects.filter(slug=slug).exists():
            slug, n = f'{base}-{n}', n + 1
        dept.slug = slug
        dept.order = (Department.objects.order_by('-order').values_list('order', flat=True).first() or 0) + 1
    dept.save()


@api(['POST'])
@handled
def department_add(request):
    boss(request)
    fill_department(Department(), request.data)
    return ok(request)


@api(['POST'])
@handled
def department_save(request, slug):
    boss(request)
    fill_department(get(Department, slug=slug, what='The department'), request.data)
    return ok(request)


@api(['POST'])
@handled
def department_delete(request, slug):
    boss(request)
    dept = get(Department, slug=slug, what='The department')
    n = dept.courses.count()
    if n:
        fail(f'{dept.name} still has {n} course{"s" if n > 1 else ""}. Move them to another department or delete them first.', 409)
    dept.delete()
    return ok(request)


# ---------------------------------------------------------------- Courses (creating and editing them uses the teachers' course editor)

@api(['POST'])
@handled
def course_status(request, slug):
    boss(request)
    c = get(Course, slug=slug, what='The course')
    status = request.data.get('status')
    if status not in Course.Status.values:
        fail('Choose a status.')
    old = c.status
    if status == Course.Status.PUBLISHED and old in (Course.Status.DRAFT, Course.Status.REVIEW):
        missing = [m.title for m in c.modules.all() if not m.has_quiz]
        if missing:
            fail(f'Add a quiz to every module before publishing. Missing in: {", ".join(missing[:3])}{" and others" if len(missing) > 3 else ""}.')
    c.status, c.admin_note = status, (request.data.get('note') or '').strip()[:2000]
    c.save(update_fields=['status', 'admin_note', 'updated_at'])
    services.course_status_changed(c, old, c.admin_note)
    return ok(request)


@api(['POST'])
@handled
def video_check(request, pk):
    """Approve a lesson's video, so students can see it, or return it to the teacher with a note."""
    boss(request)
    les = get(Lesson, pk=pk, what='The lesson')
    if not les.has_video:
        fail('This lesson has no video.')
    approve, note = bool(request.data.get('approve')), text(request.data, 'note', 200)
    if not approve and not note:
        fail('Tell the teacher what to change.', field='note')
    les.video_status = Lesson.VideoStatus.APPROVED if approve else Lesson.VideoStatus.REJECTED
    les.video_note = '' if approve else note
    if not les.video_seconds:
        les.video_seconds = min(int(number(request.data.get('seconds')) + 0.5), 86400) or None
    les.save(update_fields=['video_status', 'video_note', 'video_seconds'])
    services.video_checked(les)
    return ok(request)


def price_of(v):
    try:
        p = Decimal(str(v).strip()).quantize(Decimal('0.01'))
    except (InvalidOperation, TypeError, ValueError):
        fail('Enter a price in rupees, such as 499. Use 0 for a free course.', field='price')
    if not Decimal('0') <= p <= Decimal('999999'):
        fail('Use a price from 0 to 9,99,999.', field='price')
    return p


@api(['POST'])
@handled
def course_price(request, slug):
    boss(request)
    c = get(Course, slug=slug, what='The course')
    c.price = price_of(request.data.get('price'))
    c.save(update_fields=['price', 'updated_at'])
    return ok(request)


# ---------------------------------------------------------------- Weekly tests and results

@api(['POST'])
@handled
def test_publish(request, pk):
    boss(request)
    t = get(WeeklyTest, pk=pk, what='The test')
    want = bool(request.data.get('published'))
    if want and not t.questions.exists():
        fail('Add questions before publishing this test.')
    was, t.published = t.published, want
    t.save(update_fields=['published'])
    if want and not was:
        services.test_published(t)
    return ok(request)


@api(['POST'])
@handled
def attempt_delete(request, pk):
    """Remove a result so the student can take the test again."""
    boss(request)
    a = get(Attempt, pk=pk, what='The result')
    services.notify([a.student], f'You can take “{a.test.title}” again.', '/student/tests')
    a.delete()
    return ok(request)


@api(['POST'])
@handled
def review_delete(request, pk):
    boss(request)
    get(Review, pk=pk, what='The review').delete()
    return ok(request)


# ---------------------------------------------------------------- Enrolments

@api(['POST'])
@handled
def enrolment_add(request):
    boss(request)
    who = str(request.data.get('student') or '').strip()
    student = find_user(who) if who else None
    if not student or student.role != User.Role.STUDENT:
        fail('No student has this user ID, email or mobile number.', field='student')
    c = get(Course, slug=request.data.get('course'), what='The course')
    _, made = services.enrol(student, c, by_admin=True)
    if not made:
        fail(f'{student.name} is already enrolled in {c.title}.', field='student')
    return ok(request)


@api(['POST'])
@handled
def enrolment_delete(request, pk):
    boss(request)
    e = get(Enrolment, pk=pk, what='The enrolment')
    services.notify([e.student], f'You were removed from {e.course.title}.', '/student/courses')
    e.delete()
    return ok(request)


# ---------------------------------------------------------------- Payments (records of money: they are never edited or deleted)

def order_of(number):
    return get(Order, number=number, what='The payment')


@api(['POST'])
@handled
def order_check(request, number):
    boss(request)
    o = order_of(number)
    if o.status not in (Order.Status.CREATED, Order.Status.PENDING) or o.gateway not in ('hdfc', 'test'):
        fail('Only payments still waiting for the bank can be checked.')
    try:
        payments.refresh(o)
    except payments.PaymentError as e:
        fail(str(e), 503)
    return ok(request)


@api(['POST'])
@handled
def order_resend(request, number):
    boss(request)
    o = order_of(number)
    if not o.fulfilled_at:
        fail('The courses for this payment are not open yet, so there is no email to send.')
    if not payments.send_receipt(o):
        fail(f'The email to {o.email} could not be sent. Check the email settings.', 503)
    return ok(request)


@api(['POST'])
@handled
def order_open(request, number):
    """For payments marked “Needs checking”, after the administrator confirmed the money with the bank."""
    boss(request)
    with transaction.atomic():
        o = Order.objects.select_for_update().filter(number=number).first() or fail('The payment was not found.', 404)
        if o.status != Order.Status.REVIEW:
            fail('Only payments marked “Needs checking” can be opened by hand.')
        o.status, o.paid_at = Order.Status.PAID, o.paid_at or o.created_at
        o.save(update_fields=['status', 'paid_at'])
    payments.fulfil(o)
    return ok(request)


# ---------------------------------------------------------------- Users and teachers

def guard(request, target):
    """Only a super administrator may change a super administrator's account."""
    if target.is_superuser and not request.user.is_superuser:
        fail('Only a super administrator can change this account.', 403)


def fill_user(request, u, d):
    name = text(d, 'name', 120)
    if len(name) < 2:
        fail('Enter the full name.', field='name')
    email = (d.get('email') or '').strip().lower()
    try:
        validate_email(email)
    except ValidationError:
        fail('Enter a valid email address.', field='email')
    if User.objects.filter(email=email).exclude(pk=u.pk).exists():
        fail('Another account uses this email.', field='email')
    mobile = normalise_mobile(d.get('mobile'))
    if mobile and not re.fullmatch(r'[6-9]\d{9}', mobile):
        fail('Enter a 10-digit mobile number, or leave it empty.', field='mobile')
    if mobile and User.objects.filter(mobile=mobile).exclude(pk=u.pk).exists():
        fail('Another account uses this mobile number.', field='mobile')
    role = d.get('role') or u.role or User.Role.TEACHER
    if role not in User.Role.values:
        fail('Choose a role.', field='role')
    if u.pk and role != u.role:
        if u.pk == request.user.pk:
            fail('You cannot change your own role.', field='role')
        if u.role == User.Role.TEACHER and u.courses.exists():
            fail(f'{u.name} still teaches {u.courses.count()} course(s). Give them to another teacher first.', field='role')
    dept = Department.objects.filter(slug=d.get('department')).first() if d.get('department') else None
    u.name, u.email, u.mobile, u.role, u.department = name, email, mobile or None, role, dept
    u.title, u.bio = text(d, 'title', 120), str(d.get('bio') or '')[:5000]
    if 'photo' in d:
        attach(request, u, 'photo', d['photo'], 'photo')
    if 'super' in d and request.user.is_superuser and u.pk != request.user.pk:
        u.is_superuser = bool(d.get('super')) and role == User.Role.ADMIN


@api(['POST'])
@handled
def user_add(request):
    """Teachers and administrators are added here. Students normally get their account by paying."""
    boss(request)
    u = User(must_change_password=True)
    fill_user(request, u, request.data)
    password = settings.DEFAULT_STUDENT_PASSWORD
    u.set_password(password)
    u.save()
    try:
        messaging.welcome_email(u, password)
        sent = True
    except messaging.SendError:
        sent = False
    return ok(request, user=str(u.pk), code=u.user_code, emailed=sent)


@api(['POST'])
@handled
def user_save(request, pk):
    boss(request)
    u = get(User, pk=pk, what='The account')
    guard(request, u)
    fill_user(request, u, request.data)
    u.save()
    return ok(request)


@api(['POST'])
@handled
def user_active(request, pk):
    boss(request)
    u = get(User, pk=pk, what='The account')
    guard(request, u)
    if u.pk == request.user.pk:
        fail('You cannot suspend your own account.')
    u.is_active = bool(request.data.get('active'))
    u.save(update_fields=['is_active'])
    return ok(request)


@api(['POST'])
@handled
def user_reset_password(request, pk):
    boss(request)
    u = get(User, pk=pk, what='The account')
    guard(request, u)
    if u.pk == request.user.pk:
        fail('Change your own password from your profile.')
    u.set_password(settings.DEFAULT_STUDENT_PASSWORD)
    u.must_change_password = True
    u.save()
    try:
        messaging.password_reset_email(u, settings.DEFAULT_STUDENT_PASSWORD)
        sent = True
    except messaging.SendError:
        sent = False
    return ok(request, emailed=sent)


# ---------------------------------------------------------------- Messages from the contact page

@api(['POST'])
@handled
def message_done(request, pk):
    boss(request)
    m = get(ContactMessage, pk=pk, what='The message')
    m.done = bool(request.data.get('done', True))
    m.save(update_fields=['done'])
    return ok(request)


# ---------------------------------------------------------------- Questions and answers for the help chat

def fill_chat(x, d):
    question, answer = text(d, 'question', 200), str(d.get('answer') or '').strip()
    if len(question) < 3:
        fail('Enter the question.', field='question')
    if ChatAnswer.objects.filter(question__iexact=question).exclude(pk=x.pk).exists():
        fail('This question already has an answer. Edit that one instead.', field='question')
    if not answer:
        fail('Enter the answer.', field='answer')
    if len(answer) > 2000:
        fail('Keep the answer under 2,000 characters.', field='answer')
    x.question, x.answer, x.keywords = question, answer, text(d, 'keywords', 300)
    x.button, x.active = bool(d.get('button')), bool(d.get('active', True))
    x.save()


@api(['POST'])
@handled
def chat_add(request):
    boss(request)
    fill_chat(ChatAnswer(), request.data)
    return ok(request)


@api(['POST'])
@handled
def chat_save(request, pk):
    boss(request)
    fill_chat(get(ChatAnswer, pk=pk, what='The question'), request.data)
    return ok(request)


@api(['POST'])
@handled
def chat_delete(request, pk):
    boss(request)
    get(ChatAnswer, pk=pk, what='The question').delete()
    return ok(request)
