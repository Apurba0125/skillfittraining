from django.conf import settings
from django.contrib import admin
from django.db.models import Count, Q, Sum
from django.utils import timezone


class SkillFitAdminSite(admin.AdminSite):
    site_header = 'SkillFit Training administration'
    site_title = 'SkillFit Training admin'
    index_title = 'Manage the platform'
    site_url = settings.SITE_URL + '/'

    def index(self, request, extra_context=None):
        from .models import ContactMessage, Course, Department, Doubt, Enrolment, LiveClass, Order, User, WeeklyTest
        today = timezone.localdate()
        users = User.objects.aggregate(students=Count('pk', filter=Q(role='student')), teachers=Count('pk', filter=Q(role='teacher')))
        month = Order.objects.filter(status='paid', paid_at__date__gte=today.replace(day=1))
        income = month.aggregate(s=Sum('amount'))['s'] or 0
        stats = [
            (f'Received this month ({month.count()} payments)', f'₹{income:,.0f}', 'learning/order/?status__exact=paid'),
            ('Students', users['students'], 'learning/user/?role__exact=student'),
            ('Teachers', users['teachers'], 'learning/user/?role__exact=teacher'),
            ('Departments', Department.objects.count(), 'learning/department/'),
            ('Published courses', Course.objects.filter(status='published').count(), 'learning/course/?status__exact=published'),
            ('Enrolments', Enrolment.objects.count(), 'learning/enrolment/'),
            ('Weekly tests open', WeeklyTest.objects.filter(published=True, opens_on__lte=today).count(), 'learning/weeklytest/'),
        ]
        todo = [
            ('Courses waiting for review', Course.objects.filter(status='review').count(), 'learning/course/?status__exact=review'),
            ('Payments that need checking', Order.objects.filter(status='review').count(), 'learning/order/?status__exact=review'),
            ('Doubts without an answer', Doubt.objects.filter(answer='').count(), 'learning/doubt/?answered=no'),
            ('Open contact messages', ContactMessage.objects.filter(done=False).count(), 'learning/contactmessage/?done__exact=0'),
            ('Live classes this week', LiveClass.objects.filter(cancelled=False, starts_at__date__gte=today, starts_at__date__lte=today + timezone.timedelta(days=7)).count(), 'learning/liveclass/'),
        ]
        quick = [
            ('Add a department', 'learning/department/add/'),
            ('Add a course', 'learning/course/add/'),
            ('Add a weekly test', 'learning/weeklytest/add/'),
            ('Add a teacher', 'learning/user/add/'),
            ('Set course prices', 'learning/course/'),
            ('See payments', 'learning/order/'),
            ('Enrol a student', 'learning/enrolment/add/'),
            ('Schedule a live class', 'learning/liveclass/add/'),
        ]
        waiting = Course.objects.filter(status='review').select_related('teacher', 'department')[:8]
        return super().index(request, {'stats': stats, 'todo': todo, 'quick': quick, 'waiting': waiting, **(extra_context or {})})
