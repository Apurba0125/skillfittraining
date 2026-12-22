"""Builds the data the website needs, in the shape its pages already use.

Each person gets only what they may see:
- everyone: departments, published courses (lesson titles only), published weekly tests (no answers), teachers, reviews, live classes
- students: lesson videos and notes, progress, notes, test results and doubts for courses they are enrolled in
- teachers: everything about their own courses, including drafts, tests with answers, results and doubts
- administrators: everything
"""
from datetime import datetime, time, timedelta

from django.conf import settings

from django.db.models import Count, Q
from django.utils import timezone

from ..models import (Attempt, ContactMessage, Course, Department, Doubt, Enrolment, LiveClass, Notification, Order, Reminder, Review,
                      SavedCourse, StudentNote, User, WeeklyTest)


def iso(dt):
    return dt.isoformat() if dt else None


def day_iso(d):
    """A date as the ISO time of local midnight, which is how the website stores days."""
    return timezone.make_aware(datetime.combine(d, time.min)).isoformat()


def file_ref(f, request):
    if not f:
        return None
    try:
        size = f.size
    except OSError:
        size = 0
    return {'id': f.name, 'name': f.name.rsplit('/', 1)[-1], 'size': size, 'url': request.build_absolute_uri(f.url) if request else f.url}


def user_json(u, full=False):
    x = {'id': str(u.pk), 'role': u.role, 'name': u.name, 'title': u.title, 'bio': u.bio,
         'status': 'active' if u.is_active else 'suspended', 'joined': iso(u.date_joined)}
    if full:
        x.update(email=u.email, mobile=u.mobile or '', code=u.user_code, mustChange=u.must_change_password,
                 department=u.department.slug if u.department_id else '', super=u.is_superuser, lastLogin=iso(u.last_login))
    return x


def course_json(c, request, content=False):
    modules = []
    for m in c.modules.all():
        lessons = []
        for l in m.lessons.all():
            x = {'id': str(l.pk), 'title': l.title, 'min': l.minutes, 'video': '', 'videoFile': None, 'notes': '', 'notesFile': None,
                 'hasNotes': bool(l.notes or l.notes_file)}
            if content:
                x.update(video=l.video_url, videoFile=file_ref(l.video_file, request), notes=l.notes, notesFile=file_ref(l.notes_file, request))
            lessons.append(x)
        modules.append({'id': str(m.pk), 'title': m.title, 'lessons': lessons})
    return {
        'id': c.slug, 'title': c.title, 'cat': c.department.slug, 'motif': c.cover_drawing, 'color': c.cover_color, 'image': file_ref(c.cover_image, request),
        'teacher': str(c.teacher_id), 'level': c.level, 'lang': c.language, 'rating': float(c.rating), 'ratings': c.ratings, 'price': float(c.price),
        'learners': getattr(c, 'n_learners', 0), 'updated': c.updated_at.strftime('%Y-%m'), 'status': c.status, 'note': c.admin_note,
        'blurb': c.blurb, 'outcomes': c.lines('outcomes'), 'needs': c.lines('prerequisites'), 'modules': modules,
    }


def test_json(t, answers=False):
    qs = []
    for q in t.questions.all():
        x = {'q': q.text, 'o': q.options}
        if answers:
            x.update(a=q.correct_index, why=q.explanation)
        qs.append(x)
    return {'id': str(t.pk), 'title': t.title, 'course': t.course.slug, 'week': t.week, 'opens': day_iso(t.opens_on), 'min': t.minutes,
            'right': float(t.marks_right), 'wrong': float(t.marks_wrong), 'published': t.published, 'questions': qs,
            'locked': t.attempts.filter(submitted_at__isnull=False).exists() if answers else False}


def build_state(request):
    u = request.user if request.user.is_authenticated and request.user.is_active else None
    if u and u.must_change_password:
        return locked_state(request, u)
    admin = bool(u and u.is_admin)
    uid = str(u.pk) if u else None

    enrolled = set(Enrolment.objects.filter(student=u).values_list('course_id', flat=True)) if u else set()
    own = set(Course.objects.filter(teacher=u).values_list('pk', flat=True)) if u and u.is_teacher else set()
    vis = Q(status=Course.Status.PUBLISHED) | Q(pk__in=enrolled | own)
    courses = (Course.objects.all() if admin else Course.objects.filter(vis)).select_related('department').annotate(
        n_learners=Count('enrolments', distinct=True)).prefetch_related('modules__lessons')
    courses = list(courses)
    ids = {c.pk for c in courses}
    staff_of = (lambda c: True) if admin else (lambda c: c.pk in own)

    # Tests: staff see all of theirs with answers; others see published ones, with answers only after taking them
    taken = {a.test_id: a for a in Attempt.objects.filter(student=u)} if u else {}
    tq = WeeklyTest.objects.filter(course_id__in=ids).select_related('course').prefetch_related('questions')
    tests = []
    for t in tq:
        staff = staff_of(t.course)
        if t.published or staff:
            done = t.pk in taken and taken[t.pk].submitted_at is not None
            tests.append(test_json(t, answers=staff or done))

    # Progress, own notes and tests started but not submitted
    learn, started = {}, {}
    if u:
        notes = {}
        for n in StudentNote.objects.filter(enrolment__student=u).select_related('enrolment__course'):
            notes.setdefault(n.enrolment.course_id, {})[str(n.lesson_id)] = n.text
        mine = {}
        for e in Enrolment.objects.filter(student=u).select_related('course').prefetch_related('completed_lessons'):
            mine[e.course.slug] = {'at': iso(e.enrolled_at), 'done': [str(x.pk) for x in e.completed_lessons.all()],
                                   'last': str(e.last_lesson_id) if e.last_lesson_id else None, 'notes': notes.get(e.course_id, {}),
                                   'completedAt': iso(e.completed_at), 'cert': e.certificate_id}
        learn[uid] = mine
        started = {str(a.test_id): iso(a.started_at) for a in taken.values() if a.submitted_at is None}

    # Results, doubts and the people they mention
    aq = Attempt.objects.filter(submitted_at__isnull=False)
    dq = Doubt.objects.all()
    if not admin:
        aq = aq.filter(Q(student=u) | Q(test__course_id__in=own)) if u else aq.none()
        dq = dq.filter(Q(student=u) | Q(course_id__in=own)) if u else dq.none()
    attempts = [{'id': str(a.pk), 'uid': str(a.student_id), 'test': str(a.test_id), 'at': iso(a.submitted_at), 'answers': a.answers, 'used': a.seconds_used} for a in aq]
    doubts = [{'id': str(d.pk), 'uid': str(d.student_id), 'course': d.course.slug, 'lesson': str(d.lesson_id) if d.lesson_id else '', 'text': d.text,
               'at': iso(d.asked_at), 'answer': d.answer} for d in dq.select_related('course') if d.course_id in ids]
    reviews = [{'id': str(r.pk), 'uid': str(r.student_id), 'course': r.course.slug, 'stars': r.stars, 'text': r.text, 'at': iso(r.created_at)}
               for r in Review.objects.filter(course_id__in=ids).select_related('course')]

    # Live classes from yesterday on; the join link only for those who may join
    lq = LiveClass.objects.filter(cancelled=False, starts_at__gte=timezone.now() - timedelta(days=1), course_id__in=ids).select_related('course')
    live = []
    for lc in lq:
        may = bool(u) and (admin or lc.course_id in own or lc.course_id in enrolled or lc.open_to_all)
        live.append({'id': str(lc.pk), 'title': lc.title, 'course': lc.course.slug, 'teacher': str(lc.course.teacher_id), 'start': iso(lc.starts_at),
                     'min': lc.minutes, 'open': lc.open_to_all, 'link': lc.link if may else ''})

    # People: teachers are public; others only by name where they appear; administrators see everyone in full
    people = {x.pk: x for x in User.objects.filter(role=User.Role.TEACHER, courses__in=ids).distinct()}
    need = {int(a['uid']) for a in attempts} | {int(d['uid']) for d in doubts} | {int(r['uid']) for r in reviews}
    people.update({x.pk: x for x in User.objects.filter(pk__in=need)})
    if admin:
        people.update({x.pk: x for x in User.objects.select_related('department')})
    users = [user_json(x, full=admin) for x in people.values() if not u or x.pk != u.pk]
    if u:
        users.append(user_json(u, full=True))

    return {
        'uid': uid,
        'users': users,
        'departments': [{'id': d.slug, 'name': d.name, 'note': d.description, 'color': d.color, 'motif': d.motif} for d in Department.objects.all()],
        'courses': [course_json(c, request, content=admin or c.pk in own or c.pk in enrolled) for c in courses],
        'tests': tests,
        'learn': learn,
        'started': started,
        'attempts': attempts,
        'doubts': doubts,
        'reviews': reviews,
        'live': live,
        'cancelled': [],
        'saved': {uid: list(SavedCourse.objects.filter(user=u).values_list('course__slug', flat=True))} if u else {},
        'reminders': {uid: [str(x) for x in Reminder.objects.filter(user=u).values_list('live_class_id', flat=True)]} if u else {},
        'inbox': [{'id': str(n.pk), 'to': uid, 'text': n.text, 'link': n.link, 'at': iso(n.created_at), 'read': n.read}
                  for n in Notification.objects.filter(user=u)[:50]] if u else [],
        'messages': [{'id': str(m.pk), 'name': m.name, 'email': m.email, 'topic': m.topic, 'text': m.text, 'at': iso(m.created_at), 'done': m.done}
                     for m in ContactMessage.objects.all()[:200]] if admin else [],
        'orders': [order_json(o) for o in Order.objects.filter(user=u).prefetch_related('courses')[:50]] if u else [],
        **(admin_data() if admin else {'enrolments': [], 'allOrders': []}),
        **shared(request),
    }


def admin_data():
    """Only for administrators: every enrolment and every payment, for the admin pages."""
    total = {c['pk']: c['n'] for c in Course.objects.annotate(n=Count('modules__lessons')).values('pk', 'n')}
    enrolments = [{'id': str(e.pk), 'uid': str(e.student_id), 'course': e.course.slug, 'at': iso(e.enrolled_at), 'order': e.order.number if e.order_id else '',
                   'progress': round(e.n_done / total[e.course_id] * 100) if total.get(e.course_id) else 0, 'cert': e.certificate_id or ''}
                  for e in Enrolment.objects.select_related('course', 'order').annotate(n_done=Count('completed_lessons'))]
    orders = [{**order_json(o), 'name': o.name, 'email': o.email, 'mobile': o.mobile, 'uid': str(o.user_id) if o.user_id else '', 'gateway': o.gateway,
               'bank': o.bank_status, 'opened': iso(o.fulfilled_at), 'newAccount': o.account_created, 'emailed': iso(o.email_sent_at)}
              for o in Order.objects.prefetch_related('courses').order_by('-created_at')[:1000]]
    return {'enrolments': enrolments, 'allOrders': orders}


def order_json(o):
    titles = [c.title for c in o.courses.all()]
    return {'number': o.number, 'status': o.status, 'amount': float(o.amount), 'at': iso(o.created_at), 'paidAt': iso(o.paid_at),
            'courses': [c.slug for c in o.courses.all()], 'titles': titles, 'method': o.payment_method, 'txn': o.txn_id}


def shared(request):
    """What every page needs whoever is looking: the cart, registration progress and settings."""
    reg = request.session.get('reg') or {}
    return {
        'cart': [s for s in request.session.get('cart', []) if isinstance(s, str)],
        'signup': {'name': reg.get('name', ''), 'email': reg.get('email', ''), 'mobile': reg.get('mobile', ''),
                   'emailOk': bool(reg.get('email_ok')), 'mobileOk': bool(reg.get('mobile_ok')), 'done': bool(reg.get('done'))},
        'payments': settings.PAYMENT_GATEWAY,
        'server': True,
        'demo': settings.DEMO_LOGIN,
        # Only super administrators can open the Django admin panel
        'adminUrl': '/manage/' if request.user.is_authenticated and request.user.is_superuser else None,
    }


def locked_state(request, u):
    """Someone who must choose their own password first sees nothing else until they do."""
    empty = {k: [] for k in ('users', 'departments', 'courses', 'tests', 'attempts', 'doubts', 'reviews', 'live', 'cancelled', 'inbox', 'messages', 'orders',
                             'enrolments', 'allOrders')}
    return {**empty, 'uid': str(u.pk), 'users': [user_json(u, full=True)], 'learn': {}, 'started': {}, 'saved': {}, 'reminders': {}, **shared(request)}
