"""The Django admin (/manage/), for super administrators only. Other administrators use the website's admin pages (/admin)."""
from django import forms
from django.conf import settings
from django.contrib import admin, messages
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth.forms import UserChangeForm
from django.contrib.auth.models import Group
from django.db.models import Count, Q
from django.urls import reverse
from django.utils.html import format_html, format_html_join

from . import messaging, payments, services
from .models import (Attempt, ChatAnswer, ContactMessage, Course, Department, Doubt, Enrolment, Lesson, LiveClass, Module, ModuleQuiz, Notification, Order,
                     Question, QuizQuestion, Review, Upload, User, WeeklyTest, normalise_mobile)

admin.site.unregister(Group)  # roles are set on each user instead


def link(obj, label=None):
    if obj is None:
        return '–'
    url = reverse(f'admin:{obj._meta.app_label}_{obj._meta.model_name}_change', args=[obj.pk])
    return format_html('<a href="{}">{}</a>', url, label or str(obj))


# ---------------------------------------------------------------- Departments

class DepartmentCourses(admin.TabularInline):
    model = Course
    fields = ['title', 'teacher', 'status']
    readonly_fields = fields
    extra = 0
    show_change_link = True
    can_delete = False
    verbose_name_plural = 'Courses in this department'

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ['name', 'description', 'course_count', 'teacher_count', 'order']
    list_editable = ['order']
    search_fields = ['name', 'description']
    prepopulated_fields = {'slug': ['name']}
    fields = ['name', 'slug', 'description', 'color', 'motif', 'order']
    inlines = [DepartmentCourses]

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(n_courses=Count('courses', distinct=True), n_teachers=Count('teachers', distinct=True))

    @admin.display(description='Courses', ordering='n_courses')
    def course_count(self, d):
        return format_html('<a href="{}?department__id__exact={}">{}</a>', reverse('admin:learning_course_changelist'), d.pk, d.n_courses)

    @admin.display(description='Teachers', ordering='n_teachers')
    def teacher_count(self, d):
        return d.n_teachers

    def delete_view(self, request, object_id, extra_context=None):
        d = self.get_object(request, object_id)
        if d and d.courses.exists():
            self.message_user(request, f'“{d}” still has {d.courses.count()} course(s). Move them to another department or delete them first.', messages.ERROR)
        return super().delete_view(request, object_id, extra_context)


# ---------------------------------------------------------------- People

def mobile_field():
    return forms.CharField(label='Mobile number', required=False, max_length=20, help_text='10 digits. +91 or a leading 0 is removed.')


class UserAddForm(forms.ModelForm):
    """New accounts get the default password (or one the administrator types) and must change it at first log in."""
    mobile = mobile_field()
    password = forms.CharField(required=False, strip=False, widget=forms.TextInput(attrs={'autocomplete': 'off'}),
                               help_text=f'Leave empty to use the default password, {settings.DEFAULT_STUDENT_PASSWORD}. '
                                         'Either way, the login details are emailed and the person must choose their own password when they first log in.')

    class Meta:
        model = User
        fields = ['name', 'email', 'mobile', 'role', 'department']

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields['role'].initial = User.Role.TEACHER  # students get accounts by paying

    def clean_mobile(self):
        v = normalise_mobile(self.cleaned_data.get('mobile'))
        if v and User.objects.filter(mobile=v).exists():
            raise forms.ValidationError('Another account uses this mobile number.')
        return v or None

    def clean_email(self):
        return (self.cleaned_data.get('email') or '').lower()

    def save(self, commit=True):
        user = super().save(commit=False)
        user.chosen_password = self.cleaned_data.get('password') or settings.DEFAULT_STUDENT_PASSWORD
        user.set_password(user.chosen_password)
        user.must_change_password = True
        if commit:
            user.save()
        return user


class UserEditForm(UserChangeForm):
    mobile = mobile_field()

    class Meta:
        model = User
        fields = '__all__'

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if 'is_superuser' in self.fields:
            self.fields['is_superuser'].label = 'Super administrator'
            self.fields['is_superuser'].help_text = ('Only for administrators. A super administrator can also open this Django admin panel. '
                                                     'Other administrators manage everything from the website’s admin pages.')

    def clean_mobile(self):
        v = normalise_mobile(self.cleaned_data.get('mobile'))
        if v and User.objects.filter(mobile=v).exclude(pk=self.instance.pk).exists():
            raise forms.ValidationError('Another account uses this mobile number.')
        return v or None


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    form, add_form = UserEditForm, UserAddForm
    list_display = ['name', 'user_code', 'email', 'mobile', 'role', 'department', 'is_active', 'date_joined']
    list_filter = ['role', 'department', 'is_active', 'must_change_password']
    search_fields = ['name', 'email', 'mobile', 'user_code']
    ordering = ['name']
    autocomplete_fields = ['department']
    actions = ['suspend', 'restore', 'reset_password']
    fieldsets = [
        (None, {'fields': ['name', 'user_code', 'email', 'mobile', 'password', 'must_change_password']}),
        ('Role', {'fields': ['role', 'is_superuser', 'department', 'is_active'],
                  'description': 'Administrators manage everything from the website’s admin pages; only super administrators can also open this panel. '
                                 'Teachers upload courses and tests. Suspended (inactive) accounts cannot log in.'}),
        ('Public profile (teachers)', {'fields': ['photo', 'title', 'bio']}),
        ('Dates', {'fields': ['last_login', 'date_joined']}),
    ]
    add_fieldsets = [(None, {'classes': ['wide'], 'fields': ['name', 'email', 'mobile', 'role', 'department', 'password'],
                             'description': 'Add teachers and administrators here. Students get their account automatically when they pay for their first course.'})]
    readonly_fields = ['user_code', 'last_login', 'date_joined']

    def save_model(self, request, obj, form, change):
        if change and obj.pk == request.user.pk and (obj.role != User.Role.ADMIN or not obj.is_superuser):
            if obj.role != User.Role.ADMIN or 'is_superuser' in form.changed_data:
                self.message_user(request, 'You cannot remove your own administrator or super administrator role.', messages.ERROR)
            obj.role, obj.is_superuser = User.Role.ADMIN, True
        if change and 'role' in form.changed_data and obj.role != User.Role.TEACHER and obj.courses.exists():
            self.message_user(request, f'{obj.name} still teaches {obj.courses.count()} course(s), so they stay a teacher. Give the courses to another teacher first.', messages.ERROR)
            obj.role = User.Role.TEACHER
        super().save_model(request, obj, form, change)
        if not change:
            try:
                messaging.welcome_email(obj, getattr(obj, 'chosen_password', settings.DEFAULT_STUDENT_PASSWORD))
                self.message_user(request, f'The login details (user ID {obj.user_code}) were emailed to {obj.email}.')
            except messaging.SendError:
                self.message_user(request, f'The account was made, but the email to {obj.email} could not be sent. Their user ID is {obj.user_code}.', messages.WARNING)

    @admin.action(description='Suspend the selected accounts')
    def suspend(self, request, qs):
        n = qs.exclude(pk=request.user.pk).update(is_active=False)
        self.message_user(request, f'{n} account(s) suspended.')

    @admin.action(description='Restore the selected accounts')
    def restore(self, request, qs):
        self.message_user(request, f'{qs.update(is_active=True)} account(s) restored.')

    @admin.action(description=f'Reset the password to {settings.DEFAULT_STUDENT_PASSWORD} and email it')
    def reset_password(self, request, qs):
        sent = failed = 0
        for u in qs.exclude(pk=request.user.pk):
            u.set_password(settings.DEFAULT_STUDENT_PASSWORD)
            u.must_change_password = True
            u.save()
            try:
                messaging.password_reset_email(u, settings.DEFAULT_STUDENT_PASSWORD)
                sent += 1
            except messaging.SendError:
                failed += 1
        self.message_user(request, f'{sent + failed} password(s) reset. They must choose a new one when they log in.'
                          + (f' {failed} email(s) could not be sent.' if failed else ''), messages.WARNING if failed else messages.SUCCESS)


# ---------------------------------------------------------------- Courses

class ModuleInline(admin.TabularInline):
    model = Module
    fields = ['order', 'title', 'lesson_count']
    readonly_fields = ['lesson_count']
    extra = 0
    show_change_link = True
    verbose_name_plural = 'Modules (open one to add lessons, videos and notes)'

    @admin.display(description='Lessons')
    def lesson_count(self, m):
        return m.lessons.count() if m.pk else 0


@admin.register(Course)
class CourseAdmin(admin.ModelAdmin):
    list_display = ['title', 'department', 'teacher', 'price', 'status_badge', 'lessons', 'learners', 'tests', 'updated_at']
    list_editable = ['price']
    list_filter = ['status', 'department', 'level', 'language', 'teacher']
    search_fields = ['title', 'blurb', 'teacher__name', 'department__name']
    autocomplete_fields = ['department', 'teacher']
    prepopulated_fields = {'slug': ['title']}
    inlines = [ModuleInline]
    actions = ['publish', 'return_to_teacher', 'unpublish']
    list_select_related = ['department', 'teacher']
    fieldsets = [
        (None, {'fields': ['title', 'slug', 'department', 'teacher', 'price']}),
        ('Details', {'fields': ['level', 'language', 'blurb', 'outcomes', 'prerequisites']}),
        ('Cover', {'fields': ['cover_image', 'cover_color', 'cover_drawing']}),
        ('Status', {'fields': ['status', 'admin_note'], 'description': 'Only published courses appear in the catalogue. Students already enrolled keep access if a course is unpublished.'}),
        ('Ratings', {'fields': ['rating', 'ratings'], 'classes': ['collapse']}),
    ]

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(
            n_lessons=Count('modules__lessons', distinct=True), n_learners=Count('enrolments', distinct=True), n_tests=Count('tests', distinct=True))

    @admin.display(description='Status', ordering='status')
    def status_badge(self, c):
        color = {'draft': '#666', 'review': '#a66b00', 'published': '#17694d', 'unpublished': '#b3203b'}[c.status]
        return format_html('<b style="color:{}">{}</b>', color, c.get_status_display())

    @admin.display(description='Lessons', ordering='n_lessons')
    def lessons(self, c):
        return c.n_lessons

    @admin.display(description='Learners', ordering='n_learners')
    def learners(self, c):
        return format_html('<a href="{}?course__id__exact={}">{}</a>', reverse('admin:learning_enrolment_changelist'), c.pk, c.n_learners)

    @admin.display(description='Weekly tests', ordering='n_tests')
    def tests(self, c):
        return format_html('<a href="{}?course__id__exact={}">{}</a>', reverse('admin:learning_weeklytest_changelist'), c.pk, c.n_tests)

    def save_model(self, request, obj, form, change):
        old = Course.objects.get(pk=obj.pk).status if change else None
        super().save_model(request, obj, form, change)
        if change:
            services.course_status_changed(obj, old, obj.admin_note)

    def _set(self, request, qs, status, label):
        n = 0
        for c in qs.select_related('teacher'):
            old, c.status = c.status, status
            c.save(update_fields=['status', 'updated_at'])
            services.course_status_changed(c, old, c.admin_note)
            n += 1
        self.message_user(request, f'{n} course(s) {label}. Their teachers were notified.')

    @admin.action(description='Publish the selected courses')
    def publish(self, request, qs):
        self._set(request, qs, Course.Status.PUBLISHED, 'published')

    @admin.action(description='Return the selected courses to their teachers as drafts')
    def return_to_teacher(self, request, qs):
        self._set(request, qs, Course.Status.DRAFT, 'returned')

    @admin.action(description='Unpublish the selected courses')
    def unpublish(self, request, qs):
        self._set(request, qs, Course.Status.UNPUBLISHED, 'unpublished')


class LessonForm(forms.ModelForm):
    """A video a super administrator adds here is approved at once, unless they choose otherwise."""
    def save(self, commit=True):
        if {'video_file', 'video_url'} & set(self.changed_data):
            self.instance.video_seconds = None
            if 'video_status' not in self.changed_data:
                self.instance.video_status = Lesson.VideoStatus.APPROVED
        return super().save(commit)


class LessonInline(admin.StackedInline):
    model = Lesson
    form = LessonForm
    extra = 0
    fields = [('order', 'title', 'minutes'), ('video_file', 'video_url'), ('video_status', 'video_note'), 'notes', 'notes_file']


@admin.register(Module)
class ModuleAdmin(admin.ModelAdmin):
    list_display = ['title', 'course', 'order', 'lesson_count']
    list_filter = ['course__department', 'course']
    search_fields = ['title', 'course__title']
    autocomplete_fields = ['course']
    inlines = [LessonInline]

    @admin.display(description='Lessons')
    def lesson_count(self, m):
        return m.lessons.count()


@admin.register(Lesson)
class LessonAdmin(admin.ModelAdmin):
    form = LessonForm
    list_display = ['title', 'module', 'course_link', 'minutes', 'has_video', 'video_status', 'has_notes']
    list_filter = ['video_status', 'module__course__department', 'module__course']
    search_fields = ['title', 'notes', 'module__title', 'module__course__title']
    autocomplete_fields = ['module']
    fields = ['module', ('order', 'title', 'minutes'), 'video_file', 'video_url', ('video_status', 'video_note'), 'notes', 'notes_file']
    list_select_related = ['module__course']

    @admin.display(description='Course')
    def course_link(self, l):
        return link(l.module.course)

    @admin.display(description='Video', boolean=True)
    def has_video(self, l):
        return bool(l.video_file or l.video_url)

    @admin.display(description='Notes', boolean=True)
    def has_notes(self, l):
        return bool(l.notes or l.notes_file)


class QuizQuestionInline(admin.StackedInline):
    model = QuizQuestion
    extra = 0
    fields = ['order', 'text', ('option_a', 'option_b'), ('option_c', 'option_d'), 'correct', 'explanation']


@admin.register(ModuleQuiz)
class ModuleQuizAdmin(admin.ModelAdmin):
    list_display = ['module', 'marks_each', 'pass_marks']
    search_fields = ['module__title', 'module__course__title']
    autocomplete_fields = ['module']
    inlines = [QuizQuestionInline]


# ---------------------------------------------------------------- Weekly tests

class QuestionInline(admin.StackedInline):
    model = Question
    extra = 0
    fields = ['order', 'text', ('option_a', 'option_b'), ('option_c', 'option_d'), 'correct', 'explanation']

    def _locked(self, obj):
        return obj is not None and obj.pk and obj.attempts.filter(submitted_at__isnull=False).exists()

    def has_add_permission(self, request, obj=None):
        return not self._locked(obj)

    def has_change_permission(self, request, obj=None):
        return not self._locked(obj)

    def has_delete_permission(self, request, obj=None):
        return not self._locked(obj)


@admin.register(WeeklyTest)
class WeeklyTestAdmin(admin.ModelAdmin):
    list_display = ['title', 'course', 'week', 'opens_on', 'state', 'question_count', 'taken', 'average']
    list_filter = ['published', 'course__department', 'course']
    search_fields = ['title', 'course__title']
    autocomplete_fields = ['course']
    inlines = [QuestionInline]
    actions = ['publish', 'unpublish']
    date_hierarchy = 'opens_on'
    fields = ['course', 'week', 'title', 'opens_on', 'minutes', ('marks_right', 'marks_wrong'), 'published']

    def get_queryset(self, request):
        return super().get_queryset(request).select_related('course').annotate(
            n_q=Count('questions', distinct=True), n_taken=Count('attempts', filter=Q(attempts__submitted_at__isnull=False), distinct=True))

    def get_readonly_fields(self, request, obj=None):
        if obj and obj.attempts.filter(submitted_at__isnull=False).exists():
            return ['course', 'minutes', 'marks_right', 'marks_wrong']  # students have taken it: keep their scores fair
        return []

    def change_view(self, request, object_id, form_url='', extra_context=None):
        t = self.get_object(request, object_id)
        if t and t.attempts.filter(submitted_at__isnull=False).exists():
            self.message_user(request, 'Students have taken this test, so its questions, time and marks are locked. To let a student retake it, delete their attempt under Attempts.', messages.WARNING)
        return super().change_view(request, object_id, form_url, extra_context)

    @admin.display(description='Status')
    def state(self, t):
        return 'Draft' if not t.published else 'Open' if t.is_open() else 'Scheduled'

    @admin.display(description='Questions', ordering='n_q')
    def question_count(self, t):
        return t.n_q

    @admin.display(description='Taken', ordering='n_taken')
    def taken(self, t):
        return format_html('<a href="{}?test__id__exact={}">{}</a>', reverse('admin:learning_attempt_changelist'), t.pk, t.n_taken)

    @admin.display(description='Average')
    def average(self, t):
        done = [a.result()['pct'] for a in t.attempts.filter(submitted_at__isnull=False)]
        return f'{round(sum(done) / len(done))}%' if done else '–'

    def save_model(self, request, obj, form, change):
        was = WeeklyTest.objects.get(pk=obj.pk).published if change else False
        super().save_model(request, obj, form, change)
        if obj.published and not was:
            services.test_published(obj)

    @admin.action(description='Publish the selected tests (students are notified)')
    def publish(self, request, qs):
        n = 0
        for t in qs.filter(published=False):
            t.published = True
            t.save(update_fields=['published'])
            services.test_published(t)
            n += 1
        self.message_user(request, f'{n} test(s) published.')

    @admin.action(description='Unpublish the selected tests')
    def unpublish(self, request, qs):
        self.message_user(request, f'{qs.update(published=False)} test(s) unpublished.')


@admin.register(Attempt)
class AttemptAdmin(admin.ModelAdmin):
    list_display = ['student', 'test', 'course', 'score', 'submitted_at']
    list_filter = ['test__course__department', 'test__course', 'test']
    search_fields = ['student__name', 'student__email', 'test__title']
    readonly_fields = ['student', 'test', 'started_at', 'submitted_at', 'answers', 'seconds_used', 'score']
    list_select_related = ['student', 'test__course']

    def has_add_permission(self, request):
        return False

    @admin.display(description='Course')
    def course(self, a):
        return a.test.course

    @admin.display(description='Score')
    def score(self, a):
        if not a.submitted_at:
            return 'In progress'
        r = a.result()
        return f"{r['score']:g} of {r['max']:g} ({r['pct']}%)"


# ---------------------------------------------------------------- Learning

@admin.register(Enrolment)
class EnrolmentAdmin(admin.ModelAdmin):
    list_display = ['student', 'course', 'department', 'enrolled_at', 'paid_by', 'progress_pct', 'certificate']
    list_filter = ['course__department', 'course', ('order', admin.EmptyFieldListFilter), ('certificate_id', admin.EmptyFieldListFilter)]
    search_fields = ['student__name', 'student__email', 'student__user_code', 'course__title', 'certificate_id', 'order__number']
    autocomplete_fields = ['student', 'course']
    readonly_fields = ['progress_pct', 'completed_at', 'certificate', 'last_lesson', 'paid_by']
    fields = ['student', 'course', 'enrolled_at', 'paid_by', 'progress_pct', 'last_lesson', 'completed_at', 'certificate']

    @admin.display(description='certificate ID')
    def certificate(self, e):
        return e.cert or '–'

    @admin.display(description='Order')
    def paid_by(self, e):
        return link(e.order) if e.order_id else 'Added by an administrator or free'
    list_select_related = ['student', 'course__department']

    @admin.display(description='Department')
    def department(self, e):
        return e.course.department

    @admin.display(description='Progress')
    def progress_pct(self, e):
        return f'{e.progress()}%' if e.pk else '–'

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if not change:
            first = obj.course.lessons().first()
            if first:
                obj.last_lesson = first
                obj.save(update_fields=['last_lesson'])
            services.notify([obj.student], f'You were enrolled in {obj.course.title}.', f'/learn/{obj.course.slug}')


class AnsweredFilter(admin.SimpleListFilter):
    title, parameter_name = 'answered', 'answered'

    def lookups(self, request, model_admin):
        return [('no', 'Waiting'), ('yes', 'Answered')]

    def queryset(self, request, qs):
        return qs.filter(answer='') if self.value() == 'no' else qs.exclude(answer='') if self.value() == 'yes' else qs


@admin.register(Doubt)
class DoubtAdmin(admin.ModelAdmin):
    list_display = ['short', 'student', 'course', 'asked_at', 'is_answered']
    list_filter = [AnsweredFilter, 'course__department', 'course']
    search_fields = ['text', 'answer', 'student__name', 'course__title']
    fields = ['student', 'course', 'lesson', 'text', 'asked_at', 'answer', 'answered_by', 'answered_at']
    readonly_fields = ['student', 'course', 'lesson', 'asked_at', 'answered_by', 'answered_at']
    list_select_related = ['student', 'course']

    def has_add_permission(self, request):
        return False

    @admin.display(description='Doubt')
    def short(self, d):
        return d.text[:70]

    @admin.display(description='Answered', boolean=True)
    def is_answered(self, d):
        return bool(d.answer)

    def save_model(self, request, obj, form, change):
        if 'answer' in form.changed_data and obj.answer.strip():
            services.doubt_answered(obj, request.user)
        super().save_model(request, obj, form, change)


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ['course', 'student', 'stars', 'short', 'created_at']
    list_filter = ['stars', 'course__department', 'course']
    search_fields = ['text', 'student__name', 'course__title']
    readonly_fields = ['student', 'course', 'created_at']

    def has_add_permission(self, request):
        return False

    @admin.display(description='Review')
    def short(self, r):
        return r.text[:80]


@admin.register(LiveClass)
class LiveClassAdmin(admin.ModelAdmin):
    list_display = ['title', 'offline', 'course', 'teacher', 'starts_at', 'minutes', 'city', 'open_to_all', 'cancelled']
    list_filter = ['offline', 'cancelled', 'open_to_all', 'course__department', 'course']
    search_fields = ['title', 'course__title', 'city', 'venue']
    fields = ['course', 'title', 'starts_at', 'minutes', 'offline', 'link', 'city', 'venue', 'open_to_all', 'cancelled']
    autocomplete_fields = ['course']
    date_hierarchy = 'starts_at'
    actions = ['cancel']
    list_select_related = ['course__teacher']

    @admin.display(description='Teacher')
    def teacher(self, lc):
        return lc.course.teacher.name

    def save_model(self, request, obj, form, change):
        was = LiveClass.objects.get(pk=obj.pk).cancelled if change else False
        super().save_model(request, obj, form, change)
        if not change:
            services.live_class_added(obj)
        elif obj.cancelled and not was:
            services.live_class_cancelled(obj)

    @admin.action(description='Cancel the selected classes (students are told)')
    def cancel(self, request, qs):
        n = 0
        for lc in qs.filter(cancelled=False):
            lc.cancelled = True
            lc.save(update_fields=['cancelled'])
            services.live_class_cancelled(lc)
            n += 1
        self.message_user(request, f'{n} class(es) cancelled.')


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ['topic', 'name', 'email', 'created_at', 'done']
    list_filter = ['done', 'topic']
    list_editable = ['done']
    search_fields = ['name', 'email', 'text']
    readonly_fields = ['name', 'email', 'topic', 'text', 'created_at', 'reply']
    fields = readonly_fields[:-1] + ['reply', 'done']

    def has_add_permission(self, request):
        return False

    @admin.display(description='Reply')
    def reply(self, m):
        return format_html('<a href="mailto:{}">Reply by email</a>', m.email)


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ['text', 'user', 'created_at', 'read']
    list_filter = ['read']
    search_fields = ['text', 'user__name', 'user__email']
    autocomplete_fields = ['user']
    fields = ['user', 'text', 'link', 'read']


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    """Payments. They are records of money, so they cannot be added, edited or deleted here."""
    list_display = ['number', 'name', 'email', 'mobile', 'amount', 'status_badge', 'gateway', 'created_at', 'paid_at']
    list_filter = ['status', 'gateway', 'account_created', 'courses__department']
    search_fields = ['number', 'name', 'email', 'mobile', 'txn_id', 'user__user_code']
    date_hierarchy = 'created_at'
    actions = ['check_with_bank', 'resend_email', 'open_courses']
    fieldsets = [
        (None, {'fields': ['number', 'status', 'amount', 'course_list', 'user', 'name', 'email', 'mobile']}),
        ('Bank', {'fields': ['gateway', 'bank_status', 'txn_id', 'payment_method', 'created_at', 'paid_at', 'raw']}),
        ('After payment', {'fields': ['fulfilled_at', 'account_created', 'email_sent_at']}),
    ]
    readonly_fields = [f for s in fieldsets for f in s[1]['fields']]

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False  # view only; the actions below still run

    @admin.display(description='Courses')
    def course_list(self, o):
        return format_html_join(', ', '{} (₹{})', ((c.title, f'{c.price:g}') for c in o.courses.all())) or '–'

    @admin.display(description='Status', ordering='status')
    def status_badge(self, o):
        color = {'paid': '#17694d', 'failed': '#b3203b', 'review': '#a66b00'}.get(o.status, '#666')
        return format_html('<b style="color:{}">{}</b>', color, o.get_status_display())

    @admin.action(description='Ask the bank again for the payment status')
    def check_with_bank(self, request, qs):
        n = 0
        for o in qs.filter(status__in=[Order.Status.CREATED, Order.Status.PENDING]):
            try:
                payments.refresh(o)
                n += 1
            except payments.PaymentError as e:
                self.message_user(request, f'{o.number}: {e}', messages.ERROR)
        self.message_user(request, f'{n} order(s) checked with the bank.')

    @admin.action(description='Send the email again (login details or receipt)')
    def resend_email(self, request, qs):
        good = sum(1 for o in qs.filter(fulfilled_at__isnull=False) if payments.send_receipt(o))
        self.message_user(request, f'{good} email(s) sent.', messages.SUCCESS if good else messages.WARNING)

    @admin.action(description='Open the courses for orders marked “Needs checking” (after you confirmed the payment with the bank)')
    def open_courses(self, request, qs):
        n = 0
        for o in qs.filter(status=Order.Status.REVIEW):
            o.status = Order.Status.PAID
            o.paid_at = o.paid_at or o.created_at
            o.save(update_fields=['status', 'paid_at'])
            payments.fulfil(o)
            n += 1
        self.message_user(request, f'{n} order(s) opened.')


@admin.register(ChatAnswer)
class ChatAnswerAdmin(admin.ModelAdmin):
    list_display = ['question', 'keywords', 'button', 'active']
    list_filter = ['active', 'button']
    search_fields = ['question', 'keywords', 'answer']


@admin.register(Upload)
class UploadAdmin(admin.ModelAdmin):
    """Files uploaded from the website that were never attached to a lesson can be deleted here."""
    list_display = ['name', 'kind', 'owner', 'created_at']
    readonly_fields = ['owner', 'kind', 'file', 'name', 'created_at']
    fields = readonly_fields

    def has_add_permission(self, request):
        return False
