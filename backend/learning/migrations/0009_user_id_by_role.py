from django.db import migrations, models


def letters(apps, schema_editor):
    """SF649126 becomes SFS649126 for a student and SFT649126 for a teacher. The old form still works to log in."""
    User = apps.get_model('learning', 'User')
    for role, prefix in (('student', 'SFS'), ('teacher', 'SFT')):
        for u in User.objects.filter(role=role, user_code__regex=r'^SF[0-9]{6}$'):
            User.objects.filter(pk=u.pk).update(user_code=prefix + u.user_code[2:])


def back(apps, schema_editor):
    User = apps.get_model('learning', 'User')
    for u in User.objects.filter(user_code__regex=r'^SF[ST][0-9]{6}$'):
        User.objects.filter(pk=u.pk).update(user_code='SF' + u.user_code[3:])


class Migration(migrations.Migration):
    dependencies = [('learning', '0008_profile_photo')]
    operations = [migrations.RunPython(letters, back)]
