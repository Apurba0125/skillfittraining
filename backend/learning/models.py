"""Everything SkillFit Training stores. Administrators manage it from the website's admin pages (/admin);
super administrators can also use the Django admin panel (/manage/)."""
import secrets
from decimal import Decimal

from django.conf import settings
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator, MaxValueValidator, MinValueValidator, RegexValidator
from django.db import models
from django.utils import timezone
from django.utils.deconstruct import deconstructible
from django.utils.text import slugify

COLOR = RegexValidator(r'^#[0-9a-fA-F]{6}$', 'Use a colour such as #3f8fd9.')
MOTIFS = ['triangle', 'pulley', 'tree', 'code', 'bars', 'speech', 'cell', 'flask', 'atom', 'cylinder', 'scatter', 'ledger']
MOTIF_CHOICES = [(m, m.capitalize()) for m in MOTIFS]


@deconstructible
class max_size:
    """Refuses files larger than the given number of megabytes."""
    def __init__(self, mb):
        self.mb = mb

    def __call__(self, f):
        if f and f.size > self.mb * 1024 * 1024:
            raise ValidationError(f'Choose a file under {self.mb} MB.')

    def __eq__(self, other):
        return isinstance(other, max_size) and other.mb == self.mb


MOBILE = RegexValidator(r'^[6-9]\d{9}$', 'Enter a 10-digit Indian mobile number.')


def normalise_mobile(v):
    """'+91 98765-43210', '09876543210' and '9876543210' all become '9876543210'."""
    digits = ''.join(ch for ch in str(v or '') if ch.isdigit())
    if len(digits) == 12 and digits.startswith('91'):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith('0'):
        digits = digits[1:]
    return digits


VIDEO_TYPES = ['mp4', 'webm', 'mov', 'm4v', 'ogv']
NOTES_TYPES = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'txt', 'md', 'png', 'jpg', 'jpeg', 'webp', 'gif']
IMAGE_TYPES = ['png', 'jpg', 'jpeg', 'webp']  # cover pictures; no SVG, which can carry scripts


def is_image(f):
    """True when the file really starts like a PNG, JPEG or WebP picture, whatever its name says."""
    pos = f.tell() if hasattr(f, 'tell') else 0
    head = f.read(12)
    f.seek(pos)
    return head.startswith(b'\x89PNG\r\n\x1a\n') or head.startswith(b'\xff\xd8\xff') or (head[:4] == b'RIFF' and head[8:12] == b'WEBP')


# ---------------------------------------------------------------- Departments

class Department(models.Model):
    """A subject area that courses belong to, such as Programming or Entrance exams."""
    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=80, unique=True, help_text='Used in web addresses. Letters, numbers and hyphens.')
    description = models.CharField(max_length=160, blank=True, help_text='A short line, such as "Class 6 to 10".')
    color = models.CharField(max_length=7, default='#3f8fd9', validators=[COLOR], help_text='Colour on the website, such as #3f8fd9.')
    motif = models.CharField('drawing', max_length=20, choices=MOTIF_CHOICES, default='code')
    order = models.PositiveSmallIntegerField(default=0, help_text='Lower numbers are listed first.')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'name']

    def __str__(self):
        return self.name


# ---------------------------------------------------------------- People

class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create(self, email, password, **extra):
        if not email:
            raise ValueError('An email is required.')
        user = self.model(email=self.normalize_email(email).lower(), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault('role', User.Role.STUDENT)
        return self._create(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra['role'], extra['is_superuser'] = User.Role.ADMIN, True
        return self._create(email, password, **extra)


class User(AbstractUser):
    """A student, teacher or administrator. Only super administrators can open the Django admin."""

    class Role(models.TextChoices):
        STUDENT = 'student', 'Student'
        TEACHER = 'teacher', 'Teacher'
        ADMIN = 'admin', 'Administrator'

    username = None
    first_name = None
    last_name = None
    email = models.EmailField('email', unique=True)
    name = models.CharField('full name', max_length=120, help_text='As it should appear on certificates.')
    user_code = models.CharField('user ID', max_length=12, unique=True, editable=False,
                                 help_text='Sent to the person by email. They can log in with it, their email or their mobile number.')
    mobile = models.CharField('mobile number', max_length=10, unique=True, null=True, blank=True, validators=[MOBILE],
                              help_text='10 digits, without +91.')
    must_change_password = models.BooleanField('must set a new password', default=False,
                                               help_text='They must choose their own password the next time they log in.')
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.STUDENT)
    department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.SET_NULL, related_name='teachers',
                                   help_text='For teachers: the department they teach in.')
    title = models.CharField('teaches', max_length=120, blank=True, help_text='For teachers, shown on their public page.')
    bio = models.TextField(blank=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['name']
    objects = UserManager()

    class Meta:
        ordering = ['name']

    def __str__(self):
        return f'{self.name} ({self.email})'

    def save(self, *args, **kwargs):
        # Administrators manage the platform from the website. Only a super administrator (an administrator
        # with is_superuser) can also open the Django admin panel, and can do everything there.
        self.email = (self.email or '').lower()
        self.mobile = normalise_mobile(self.mobile) or None
        self.is_superuser = self.role == self.Role.ADMIN and self.is_superuser
        self.is_staff = self.is_superuser
        if not self.user_code:
            while True:
                code = 'SF' + ''.join(secrets.choice('0123456789') for _ in range(6))
                if not User.objects.filter(user_code=code).exists():
                    break
            self.user_code = code
        super().save(*args, **kwargs)

    @property
    def is_teacher(self):
        return self.role == self.Role.TEACHER

    @property
    def is_admin(self):
        return self.role == self.Role.ADMIN


# ---------------------------------------------------------------- Courses

class Course(models.Model):
    class Status(models.TextChoices):
        DRAFT = 'draft', 'Draft'
        REVIEW = 'review', 'In review'
        PUBLISHED = 'published', 'Published'
        UNPUBLISHED = 'unpublished', 'Unpublished'

    LEVELS = [('Beginner', 'Beginner'), ('Intermediate', 'Intermediate'), ('Advanced', 'Advanced')]
    LANGUAGES = [('English', 'English'), ('Hindi', 'Hindi'), ('Bengali', 'Bengali')]

    slug = models.SlugField(max_length=90, unique=True, help_text='Used in the course web address.')
    title = models.CharField(max_length=120)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name='courses')
    teacher = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name='courses',
                                limit_choices_to={'role': 'teacher'})
    level = models.CharField(max_length=20, choices=LEVELS, default='Beginner')
    language = models.CharField(max_length=20, choices=LANGUAGES, default='English')
    price = models.DecimalField('price (₹)', max_digits=8, decimal_places=2, default=Decimal('0'), validators=[MinValueValidator(Decimal('0'))],
                                help_text='What a student pays to enrol, in rupees. 0 makes the course free.')
    blurb = models.TextField('short description', blank=True)
    outcomes = models.TextField('what students will learn', blank=True, help_text='One point per line.')
    prerequisites = models.TextField('what they need before starting', blank=True, help_text='One point per line.')
    cover_color = models.CharField(max_length=7, default='#3f8fd9', validators=[COLOR])
    cover_drawing = models.CharField(max_length=20, choices=MOTIF_CHOICES, default='code')
    cover_image = models.FileField('cover picture', upload_to='courses/covers/%Y/%m/', blank=True,
                                   validators=[FileExtensionValidator(IMAGE_TYPES), max_size(settings.MAX_COVER_MB)],
                                   help_text=f'Optional. PNG, JPG or WebP, up to {settings.MAX_COVER_MB} MB, wide (16:10, such as 1600 × 1000). '
                                             'Shown instead of the colour and drawing.')
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.DRAFT)
    admin_note = models.TextField(blank=True, help_text='Shown to the teacher, for example why a course was returned.')
    rating = models.DecimalField(max_digits=2, decimal_places=1, default=0)
    ratings = models.PositiveIntegerField(default=0, help_text='Number of ratings')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['title']

    def __str__(self):
        return self.title

    def clean(self):
        if self.teacher_id and self.teacher.role != User.Role.TEACHER:
            raise ValidationError({'teacher': 'Choose a teacher account.'})

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.title)[:80] or 'course'
            slug, n = base, 2
            while Course.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, n = f'{base}-{n}', n + 1
            self.slug = slug
        super().save(*args, **kwargs)

    def lessons(self):
        return Lesson.objects.filter(module__course=self).order_by('module__order', 'module__id', 'order', 'id')

    def lines(self, field):
        return [x.strip() for x in getattr(self, field).splitlines() if x.strip()]


class Module(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='modules')
    title = models.CharField(max_length=120)
    order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return f'{self.course}: {self.title}'


class Lesson(models.Model):
    module = models.ForeignKey(Module, on_delete=models.CASCADE, related_name='lessons')
    title = models.CharField(max_length=160)
    order = models.PositiveSmallIntegerField(default=0)
    minutes = models.PositiveSmallIntegerField(default=10, validators=[MinValueValidator(1)])
    video_file = models.FileField('video upload', upload_to='lessons/videos/%Y/%m/', blank=True,
                                  validators=[FileExtensionValidator(VIDEO_TYPES), max_size(settings.MAX_VIDEO_MB)],
                                  help_text=f'MP4 or WebM, up to {settings.MAX_VIDEO_MB} MB. Used instead of the link when both are given.')
    video_url = models.URLField('video link', blank=True, help_text='YouTube, Vimeo or a direct link to a video file.')
    notes = models.TextField('lesson notes', blank=True, help_text='Shown to students under the video.')
    notes_file = models.FileField('notes file', upload_to='lessons/notes/%Y/%m/', blank=True,
                                  validators=[FileExtensionValidator(NOTES_TYPES), max_size(settings.MAX_NOTES_MB)],
                                  help_text=f'PDF, slides, document or image, up to {settings.MAX_NOTES_MB} MB. Students can download it.')

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return self.title

    @property
    def course(self):
        return self.module.course


class Upload(models.Model):
    """A file a teacher uploaded from the website before saving the course it belongs to."""
    KINDS = [('video', 'Video'), ('notes', 'Notes'), ('cover', 'Cover picture')]
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='uploads')
    kind = models.CharField(max_length=10, choices=KINDS)
    file = models.FileField(upload_to='uploads/%Y/%m/')
    name = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)
    token = models.CharField(max_length=64, unique=True, default=secrets.token_urlsafe)

    def __str__(self):
        return self.name


# ---------------------------------------------------------------- Weekly tests

class WeeklyTest(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='tests')
    week = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(52)])
    title = models.CharField(max_length=120)
    opens_on = models.DateField(help_text='Students can take it from this day.')
    minutes = models.PositiveSmallIntegerField('time allowed (minutes)', default=10, validators=[MinValueValidator(1), MaxValueValidator(180)])
    marks_right = models.DecimalField('marks for a right answer', max_digits=5, decimal_places=2, default=Decimal('1'), validators=[MinValueValidator(Decimal('0.25'))])
    marks_wrong = models.DecimalField('marks for a wrong answer', max_digits=5, decimal_places=2, default=Decimal('0'),
                                      validators=[MaxValueValidator(Decimal('0'))], help_text='0, or negative marking such as -1.')
    published = models.BooleanField(default=False, help_text='Enrolled students see it and are notified.')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['course__title', 'week']
        constraints = [models.UniqueConstraint(fields=['course', 'week'], name='one_test_per_week')]
        verbose_name = 'weekly test'

    def __str__(self):
        return f'Week {self.week}: {self.title}'

    def clean(self):
        if self.marks_wrong is not None and self.marks_right is not None and -self.marks_wrong > self.marks_right:
            raise ValidationError({'marks_wrong': 'A wrong answer cannot lose more than a right answer gains.'})

    def is_open(self):
        return self.published and self.opens_on <= timezone.localdate()

    def score(self, answers):
        qs = list(self.questions.all())
        right = sum(1 for i, q in enumerate(qs) if i < len(answers) and answers[i] is not None and answers[i] == q.correct_index)
        wrong = sum(1 for i, q in enumerate(qs) if i < len(answers) and answers[i] is not None and answers[i] != q.correct_index)
        score = right * self.marks_right + wrong * self.marks_wrong
        top = len(qs) * self.marks_right
        pct = max(0, round(score / top * 100)) if top else 0
        return {'right': right, 'wrong': wrong, 'skipped': len(qs) - right - wrong, 'score': score, 'max': top, 'pct': pct}


class Question(models.Model):
    LETTERS = [('A', 'A'), ('B', 'B'), ('C', 'C'), ('D', 'D')]
    test = models.ForeignKey(WeeklyTest, on_delete=models.CASCADE, related_name='questions')
    order = models.PositiveSmallIntegerField(default=0)
    text = models.TextField('question')
    option_a = models.CharField(max_length=300)
    option_b = models.CharField(max_length=300)
    option_c = models.CharField(max_length=300)
    option_d = models.CharField(max_length=300)
    correct = models.CharField('right option', max_length=1, choices=LETTERS, default='A')
    explanation = models.TextField(blank=True, help_text='Shown to students with their result.')

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return self.text[:80]

    @property
    def options(self):
        return [self.option_a, self.option_b, self.option_c, self.option_d]

    @property
    def correct_index(self):
        return 'ABCD'.index(self.correct)

    def clean(self):
        opts = [o.strip().lower() for o in self.options]
        if all(opts) and len(set(opts)) < 4:
            raise ValidationError('The four options must be different.')


# ---------------------------------------------------------------- Learning

class Enrolment(models.Model):
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='enrolments', limit_choices_to={'role': 'student'})
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='enrolments')
    enrolled_at = models.DateTimeField(default=timezone.now)
    completed_lessons = models.ManyToManyField(Lesson, blank=True, related_name='+')
    last_lesson = models.ForeignKey(Lesson, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')
    completed_at = models.DateTimeField(null=True, blank=True)
    certificate_id = models.CharField(max_length=12, unique=True, null=True, blank=True)
    order = models.ForeignKey('Order', null=True, blank=True, on_delete=models.SET_NULL, related_name='enrolments',
                              help_text='The payment that opened this course. Empty when an administrator enrolled the student or the course is free.')

    class Meta:
        ordering = ['-enrolled_at']
        constraints = [models.UniqueConstraint(fields=['student', 'course'], name='enrol_once')]

    def __str__(self):
        return f'{self.student.name} in {self.course}'

    def clean(self):
        if self.student_id and self.student.role != User.Role.STUDENT:
            raise ValidationError({'student': 'Choose a student account.'})

    def progress(self):
        total = self.course.lessons().count()
        return round(self.completed_lessons.count() / total * 100) if total else 0

    def check_complete(self):
        """Issue the certificate once every lesson is done. Returns True when it was just issued."""
        if self.certificate_id or not self.course.lessons().exists():
            return False
        if self.course.lessons().exclude(pk__in=self.completed_lessons.values('pk')).exists():
            return False
        while True:
            cid = 'SC-' + secrets.token_hex(3).upper()
            if not Enrolment.objects.filter(certificate_id=cid).exists():
                break
        self.certificate_id, self.completed_at = cid, timezone.now()
        self.save(update_fields=['certificate_id', 'completed_at'])
        return True


class StudentNote(models.Model):
    """A student's own notes on a lesson. Only that student sees them."""
    enrolment = models.ForeignKey(Enrolment, on_delete=models.CASCADE, related_name='notes')
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name='+')
    text = models.TextField(blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['enrolment', 'lesson'], name='one_note_per_lesson')]


class Attempt(models.Model):
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='attempts')
    test = models.ForeignKey(WeeklyTest, on_delete=models.CASCADE, related_name='attempts')
    started_at = models.DateTimeField(default=timezone.now)
    submitted_at = models.DateTimeField(null=True, blank=True)
    answers = models.JSONField(default=list, blank=True, help_text='The option each question was answered with (0 to 3), or empty.')
    seconds_used = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['-started_at']
        constraints = [models.UniqueConstraint(fields=['student', 'test'], name='take_test_once')]

    def __str__(self):
        return f'{self.student.name}: {self.test}'

    def result(self):
        return self.test.score(self.answers or [])


class Doubt(models.Model):
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='doubts')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='doubts')
    lesson = models.ForeignKey(Lesson, null=True, blank=True, on_delete=models.SET_NULL, related_name='doubts')
    text = models.TextField('question')
    answer = models.TextField(blank=True)
    asked_at = models.DateTimeField(default=timezone.now)
    answered_at = models.DateTimeField(null=True, blank=True)
    answered_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='+')

    class Meta:
        ordering = ['-asked_at']

    def __str__(self):
        return self.text[:80]


class Review(models.Model):
    student = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reviews')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='reviews')
    stars = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    text = models.TextField(blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-created_at']
        constraints = [models.UniqueConstraint(fields=['student', 'course'], name='review_once')]

    def __str__(self):
        return f'{self.stars}★ {self.course}'


class LiveClass(models.Model):
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='live_classes')
    title = models.CharField(max_length=160)
    starts_at = models.DateTimeField()
    minutes = models.PositiveSmallIntegerField(default=60, validators=[MinValueValidator(10)])
    link = models.URLField('video link', blank=True, help_text='Zoom, Google Meet or any stream.')
    open_to_all = models.BooleanField(default=False, help_text='Any logged-in student can join, not only those enrolled.')
    cancelled = models.BooleanField(default=False)

    class Meta:
        ordering = ['starts_at']
        verbose_name_plural = 'live classes'

    def __str__(self):
        return self.title


class SavedCourse(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='saved')
    course = models.ForeignKey(Course, on_delete=models.CASCADE, related_name='+')

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'course'], name='save_once')]


class Reminder(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reminders')
    live_class = models.ForeignKey(LiveClass, on_delete=models.CASCADE, related_name='+')

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'live_class'], name='remind_once')]


class Notification(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    text = models.CharField(max_length=300)
    link = models.CharField(max_length=200, blank=True)
    read = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.text


class ContactMessage(models.Model):
    name = models.CharField(max_length=120)
    email = models.EmailField()
    topic = models.CharField(max_length=120)
    text = models.TextField('message')
    done = models.BooleanField(default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['done', '-created_at']
        verbose_name = 'contact message'

    def __str__(self):
        return f'{self.topic} from {self.name}'


# ---------------------------------------------------------------- Registration and payments

class OtpCode(models.Model):
    """A one-time code sent to an email address or mobile number while someone registers. Only a hash is kept."""
    CHANNELS = [('email', 'Email'), ('mobile', 'Mobile')]
    channel = models.CharField(max_length=6, choices=CHANNELS)
    destination = models.CharField(max_length=254, db_index=True)
    code_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(default=timezone.now)
    expires_at = models.DateTimeField()
    tries = models.PositiveSmallIntegerField(default=0)
    used = models.BooleanField(default=False)

    class Meta:
        ordering = ['-created_at']


class Order(models.Model):
    """One checkout: the courses a student pays for in one payment."""

    class Status(models.TextChoices):
        CREATED = 'created', 'Started'
        PENDING = 'pending', 'Waiting for the bank'
        PAID = 'paid', 'Paid'
        FAILED = 'failed', 'Failed'
        REVIEW = 'review', 'Needs checking'

    number = models.CharField('order number', max_length=21, unique=True, editable=False)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='orders',
                             help_text='Filled in once the payment is received and the account exists.')
    name = models.CharField(max_length=120)
    email = models.EmailField()
    mobile = models.CharField(max_length=10, blank=True)
    courses = models.ManyToManyField(Course, related_name='orders')
    amount = models.DecimalField('amount (₹)', max_digits=10, decimal_places=2)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.CREATED)
    gateway = models.CharField(max_length=10, help_text='hdfc, test (local testing only) or free.')
    bank_status = models.CharField('status from the bank', max_length=40, blank=True)
    txn_id = models.CharField('transaction ID', max_length=80, blank=True)
    payment_method = models.CharField(max_length=40, blank=True)
    payment_url = models.URLField(max_length=500, blank=True)
    raw = models.JSONField('last reply from the bank', default=dict, blank=True)
    created_at = models.DateTimeField(default=timezone.now)
    paid_at = models.DateTimeField(null=True, blank=True)
    fulfilled_at = models.DateTimeField('courses opened at', null=True, blank=True)
    account_created = models.BooleanField(default=False, help_text='This payment created the student’s account.')
    email_sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.number

    def save(self, *args, **kwargs):
        if not self.number:
            while True:
                # Letters and digits only, at most 21 characters, as the bank requires
                n = 'SF' + timezone.localtime().strftime('%y%m%d') + secrets.token_hex(4).upper()
                if not Order.objects.filter(number=n).exists():
                    break
            self.number = n
        super().save(*args, **kwargs)
