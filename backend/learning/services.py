"""Rules shared by the Django admin and the website API, so both behave the same way."""
from django.utils import timezone

from .models import Course, Enrolment, Notification, User


def notify(users, text, link=''):
    Notification.objects.bulk_create([Notification(user=u, text=text[:300], link=link) for u in users])


def students_of(course):
    return User.objects.filter(enrolments__course=course)


def admins():
    return User.objects.filter(role=User.Role.ADMIN, is_active=True)


def course_status_changed(course, old_status, why=''):
    """Tell the teacher when an administrator publishes, returns or unpublishes their course."""
    if old_status == course.status:
        return
    text = {
        Course.Status.PUBLISHED: f'{course.title} is now published.',
        Course.Status.DRAFT: f'{course.title} was returned for changes' + (f': {why}' if why else '.'),
        Course.Status.UNPUBLISHED: f'{course.title} was taken off the catalogue' + (f': {why}' if why else '.'),
        Course.Status.REVIEW: None,
    }.get(course.status)
    if text:
        notify([course.teacher], text, '/teach/courses')
    if course.status == Course.Status.REVIEW:
        notify(admins(), f'{course.teacher.name} sent {course.title} for review.', '/admin/courses?status=review')


def test_published(test):
    notify(students_of(test.course), f'New weekly test in {test.course.title}: {test.title}, opens {test.opens_on:%d %b %Y}.', '/student/tests')


def live_class_added(lc):
    notify(students_of(lc.course), f'New live class: {lc.title}, {timezone.localtime(lc.starts_at):%d %b at %H:%M}.', '/student/timetable')


def live_class_cancelled(lc):
    notify(students_of(lc.course), f'Live class cancelled: {lc.title}.', '/student/timetable')


def doubt_answered(doubt, by):
    doubt.answered_by, doubt.answered_at = by, doubt.answered_at or timezone.now()
    notify([doubt.student], f'{by.name} answered your doubt in {doubt.course.title}.', '/student/doubts')


def enrol(student, course, by_admin=False):
    e, made = Enrolment.objects.get_or_create(student=student, course=course)
    if made:
        first = course.lessons().first()
        if first:
            e.last_lesson = first
            e.save(update_fields=['last_lesson'])
        if by_admin:
            notify([student], f'You were enrolled in {course.title}.', f'/learn/{course.slug}')
    return e, made
