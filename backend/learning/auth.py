"""Log in with an email address, a mobile number or a user ID (such as SFS123456)."""
import re

from django.conf import settings
from django.contrib.auth.backends import ModelBackend

from .models import User, normalise_mobile


def by_code(code):
    """The person with this user ID. The number alone says who it is, so an ID from before the role letters (SF123456) still works."""
    m = re.fullmatch(r'SF[ST]?([0-9]{6})', (code or '').strip().upper())
    return User.objects.filter(user_code__endswith=m[1]).first() if m else None


def find_user(login):
    login = (login or '').strip()
    if not login:
        return None
    if login.lower() == 'admin' and settings.ADMIN_LOGIN_EMAIL:  # a short name for one administrator
        return User.objects.filter(email=settings.ADMIN_LOGIN_EMAIL, role=User.Role.ADMIN).first()
    if '@' in login:
        return User.objects.filter(email=login.lower()).first()
    if login.upper().startswith('SF'):
        return by_code(login)
    mobile = normalise_mobile(login)
    return User.objects.filter(mobile=mobile).first() if len(mobile) == 10 else None


class LoginBackend(ModelBackend):
    def authenticate(self, request, username=None, password=None, **kwargs):
        user = find_user(username or kwargs.get('email'))
        if user is None:
            User().set_password(password or '')  # same time taken whether or not the account exists
            return None
        if user.check_password(password or '') and self.user_can_authenticate(user):
            return user
        return None
