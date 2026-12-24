"""Loads the demo departments, people, courses, tests and progress.

    python manage.py seed_demo            # only into an empty database
    python manage.py seed_demo --reset    # deletes ALL platform data first, except real administrator accounts

Every demo account gets the password in settings.DEMO_PASSWORD. Change them before real use.
"""
import json
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from learning.models import (Attempt, ChatAnswer, ContactMessage, Course, Department, Doubt, Enrolment, LiveClass, Module, Lesson, Notification,
                             Order, OtpCode, Question, Review, User, WeeklyTest)

DATA = Path(__file__).resolve().parents[2] / 'fixtures' / 'demo.json'
PRICES = {'Beginner': Decimal('499'), 'Intermediate': Decimal('999'), 'Advanced': Decimal('1499')}  # sample prices; the admin sets the real ones


class Command(BaseCommand):
    help = 'Load the SkillFit Training demo data.'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='Delete all users, courses and progress first.')

    @transaction.atomic
    def handle(self, *args, reset=False, **opts):
        if reset:
            for m in [Notification, ContactMessage, ChatAnswer, Review, Doubt, Attempt, Enrolment, Order, OtpCode, LiveClass, WeeklyTest, Course, Department]:
                m.objects.all().delete()
            # Real administrators (not the demo ones) are kept, so a reset never locks you out of the admin panel
            User.objects.exclude(role=User.Role.ADMIN, email__regex=r'^(?!.*@skillfittraining\.test$)').delete()
        elif User.objects.exclude(role=User.Role.ADMIN).exists() or Course.objects.exists():
            raise CommandError('The database already has data. Use --reset to replace it with the demo (this deletes everything).')

        d = json.loads(DATA.read_text(encoding='utf-8'))
        now, today = timezone.now(), timezone.localdate()
        day = lambda n: now + timedelta(days=n)  # noqa: E731

        depts = {x['slug']: Department.objects.create(slug=x['slug'], name=x['name'], description=x['description'], color=x['color'],
                                                     motif=x.get('motif', 'code'), order=i) for i, x in enumerate(d['departments'])}
        users = {}
        for u in d['users']:
            users[u['key']] = User.objects.create_user(email=u['email'], password=settings.DEMO_PASSWORD, name=u['name'], role=u['role'],
                                                       title=u['title'], bio=u['bio'], date_joined=day(u['joined_days']))
        courses, lessons = {}, {}
        for c in d['courses']:
            teacher = users[c['teacher']]
            course = Course.objects.create(slug=c['slug'], title=c['title'], department=depts[c['department']], teacher=teacher,
                                           level=c['level'], language=c['language'], status=c['status'], blurb=c['blurb'], price=PRICES.get(c['level'], Decimal('499')),
                                           outcomes='\n'.join(c['outcomes']), prerequisites='\n'.join(c['needs']), cover_color=c['color'],
                                           cover_drawing=c['motif'], rating=Decimal(str(c['rating'])), ratings=c['ratings'])
            if not teacher.department_id:
                teacher.department = course.department
                teacher.save(update_fields=['department'])
            courses[c['slug']] = course
            for mi, m in enumerate(c['modules']):
                mod = Module.objects.create(course=course, title=m['title'], order=mi)
                for li, l in enumerate(m['lessons']):
                    lessons[(c['slug'], l['key'])] = Lesson.objects.create(module=mod, title=l['title'], minutes=l['minutes'], notes=l['notes'], order=li)
        tests = {}
        for t in d['tests']:
            test = WeeklyTest.objects.create(course=courses[t['course']], week=t['week'], title=t['title'], opens_on=today + timedelta(days=t['opens_days']),
                                             minutes=t['minutes'], marks_right=Decimal(str(t['right'])), marks_wrong=Decimal(str(t['wrong'])), published=True)
            for qi, q in enumerate(t['questions']):
                Question.objects.create(test=test, order=qi, text=q['q'], option_a=q['o'][0], option_b=q['o'][1], option_c=q['o'][2], option_d=q['o'][3],
                                        correct='ABCD'[q['a']], explanation=q.get('why', ''))
            tests[t['key']] = test
        for e in d['enrolments']:
            en = Enrolment.objects.create(student=users[e['student']], course=courses[e['course']], enrolled_at=day(e['enrolled_days']),
                                          last_lesson=lessons.get((e['course'], e['last'])))
            en.completed_lessons.set([lessons[(e['course'], k)] for k in e['done']])
            if e['certificate']:
                en.certificate_id, en.completed_at = e['certificate'], day(e['completed_days'])
                en.save(update_fields=['certificate_id', 'completed_at'])
        for a in d['attempts']:
            at = day(a['taken_days'])
            Attempt.objects.create(student=users[a['student']], test=tests[a['test']], answers=a['answers'], seconds_used=a['seconds'],
                                   started_at=at - timedelta(seconds=a['seconds']), submitted_at=at)
        for x in d['doubts']:
            c = courses[x['course']]
            Doubt.objects.create(student=users[x['student']], course=c, lesson=lessons.get((x['course'], x['lesson'])), text=x['text'], answer=x['answer'],
                                 asked_at=day(x['asked_days']), answered_at=day(x['asked_days'] + 1) if x['answer'] else None,
                                 answered_by=c.teacher if x['answer'] else None)
        for lc in d['live']:
            LiveClass.objects.create(course=courses[lc['course']], title=lc['title'], starts_at=now + timedelta(minutes=lc['starts_in_minutes']),
                                     minutes=lc['minutes'], open_to_all=lc['open'])
        for slug, title, days, city, venue, everyone in [('mechanics-jee', 'Physics lab day', 3, 'Salt Lake, Kolkata', 'Room 4, 12 Sample Road', False),
                                                         ('interview-english', 'Mock interviews in person', 6, 'Howrah', 'Hall B, 3 Sample Street', True)]:
            LiveClass.objects.create(course=courses[slug], title=title, starts_at=(timezone.localtime(now) + timedelta(days=days)).replace(hour=11, minute=0, second=0, microsecond=0),
                                     minutes=120, offline=True, city=city, venue=venue, open_to_all=everyone)
        for n in d['notifications']:
            link = n['link'].replace('/admin/courses', '/admin/courses?status=review')
            Notification.objects.create(user=users[n['user']], text=n['text'], link=link, read=n['read'], created_at=day(n['days']))

        if opts.get('verbosity', 1):
            self.stdout.write(self.style.SUCCESS(
                f"Loaded {len(depts)} departments, {len(users)} users, {len(courses)} courses, {len(lessons)} lessons, {len(tests)} weekly tests.\n"
                f"Every demo account uses the password: {settings.DEMO_PASSWORD}\n"
                f"Administrator: {next(u['email'] for u in d['users'] if u['role'] == 'admin')}"))
