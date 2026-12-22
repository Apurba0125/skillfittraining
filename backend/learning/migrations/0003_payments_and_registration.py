"""Paid courses, registration with email and mobile codes, user IDs and orders."""
import secrets
from decimal import Decimal

import django.core.validators
import django.db.models.deletion
import django.utils.timezone
from django.conf import settings
from django.db import migrations, models


def fill_users(apps, schema_editor):
    """Give every existing account a user ID, and keep valid mobile numbers from the old phone field."""
    User = apps.get_model('learning', 'User')
    used_codes, used_mobiles = set(), set()
    for u in User.objects.all():
        while True:
            code = 'SF' + ''.join(secrets.choice('0123456789') for _ in range(6))
            if code not in used_codes:
                break
        used_codes.add(code)
        digits = ''.join(ch for ch in (u.phone or '') if ch.isdigit())
        if len(digits) == 12 and digits.startswith('91'):
            digits = digits[2:]
        elif len(digits) == 11 and digits.startswith('0'):
            digits = digits[1:]
        mobile = digits if len(digits) == 10 and digits[0] in '6789' and digits not in used_mobiles else None
        if mobile:
            used_mobiles.add(mobile)
        User.objects.filter(pk=u.pk).update(user_code=code, mobile=mobile)


class Migration(migrations.Migration):

    dependencies = [
        ('learning', '0002_upload_token_length'),
    ]

    operations = [
        migrations.AddField(model_name='user', name='user_code', field=models.CharField(max_length=12, null=True, editable=False)),
        migrations.AddField(model_name='user', name='mobile', field=models.CharField(max_length=10, null=True, blank=True)),
        migrations.RunPython(fill_users, migrations.RunPython.noop),
        migrations.RemoveField(model_name='user', name='phone'),
        migrations.AlterField(
            model_name='user', name='user_code',
            field=models.CharField('user ID', max_length=12, unique=True, editable=False,
                                   help_text='Sent to the person by email. They can log in with it, their email or their mobile number.'),
        ),
        migrations.AlterField(
            model_name='user', name='mobile',
            field=models.CharField('mobile number', max_length=10, unique=True, null=True, blank=True, help_text='10 digits, without +91.',
                                   validators=[django.core.validators.RegexValidator('^[6-9]\\d{9}$', 'Enter a 10-digit Indian mobile number.')]),
        ),
        migrations.AddField(
            model_name='user', name='must_change_password',
            field=models.BooleanField('must set a new password', default=False, help_text='They must choose their own password the next time they log in.'),
        ),
        migrations.AddField(
            model_name='course', name='price',
            field=models.DecimalField('price (₹)', max_digits=8, decimal_places=2, default=Decimal('0'),
                                      validators=[django.core.validators.MinValueValidator(Decimal('0'))],
                                      help_text='What a student pays to enrol, in rupees. 0 makes the course free.'),
        ),
        migrations.CreateModel(
            name='OtpCode',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('channel', models.CharField(choices=[('email', 'Email'), ('mobile', 'Mobile')], max_length=6)),
                ('destination', models.CharField(db_index=True, max_length=254)),
                ('code_hash', models.CharField(max_length=64)),
                ('created_at', models.DateTimeField(default=django.utils.timezone.now)),
                ('expires_at', models.DateTimeField()),
                ('tries', models.PositiveSmallIntegerField(default=0)),
                ('used', models.BooleanField(default=False)),
            ],
            options={'ordering': ['-created_at']},
        ),
        migrations.CreateModel(
            name='Order',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('number', models.CharField(editable=False, max_length=21, unique=True, verbose_name='order number')),
                ('name', models.CharField(max_length=120)),
                ('email', models.EmailField(max_length=254)),
                ('mobile', models.CharField(blank=True, max_length=10)),
                ('amount', models.DecimalField(decimal_places=2, max_digits=10, verbose_name='amount (₹)')),
                ('status', models.CharField(choices=[('created', 'Started'), ('pending', 'Waiting for the bank'), ('paid', 'Paid'), ('failed', 'Failed'),
                                                     ('review', 'Needs checking')], default='created', max_length=10)),
                ('gateway', models.CharField(help_text='hdfc, test (local testing only) or free.', max_length=10)),
                ('bank_status', models.CharField(blank=True, max_length=40, verbose_name='status from the bank')),
                ('txn_id', models.CharField(blank=True, max_length=80, verbose_name='transaction ID')),
                ('payment_method', models.CharField(blank=True, max_length=40)),
                ('payment_url', models.URLField(blank=True, max_length=500)),
                ('raw', models.JSONField(blank=True, default=dict, verbose_name='last reply from the bank')),
                ('created_at', models.DateTimeField(default=django.utils.timezone.now)),
                ('paid_at', models.DateTimeField(blank=True, null=True)),
                ('fulfilled_at', models.DateTimeField(blank=True, null=True, verbose_name='courses opened at')),
                ('account_created', models.BooleanField(default=False, help_text='This payment created the student’s account.')),
                ('email_sent_at', models.DateTimeField(blank=True, null=True)),
                ('courses', models.ManyToManyField(related_name='orders', to='learning.course')),
                ('user', models.ForeignKey(blank=True, help_text='Filled in once the payment is received and the account exists.', null=True,
                                           on_delete=django.db.models.deletion.SET_NULL, related_name='orders', to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ['-created_at']},
        ),
        migrations.AddField(
            model_name='enrolment', name='order',
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name='enrolments', to='learning.order',
                                    help_text='The payment that opened this course. Empty when an administrator enrolled the student or the course is free.'),
        ),
    ]
