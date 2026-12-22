"""Log in with an email address, a mobile number or a user ID (such as SF123456)."""
from django.contrib.auth.backends import ModelBackend

from .models import User, normalise_mobile


def find_user(login):
    login = (login or '').strip()
    if not login:
        return None
    if '@' in login:
        return User.objects.filter(email=login.lower()).first()
    if login.upper().startswith('SF'):
        return User.objects.filter(user_code=login.upper()).first()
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
