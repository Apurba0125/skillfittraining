"""Who may open the Django admin panel (/manage/).

- Someone who must choose a new password (a new account, or after a reset) opens nothing there until they do.
- Administrators who are not super administrators work in the website's admin pages (/admin), so they are sent there.
  Super administrators are the only ones who can use the Django panel.
"""
from django.conf import settings
from django.http import HttpResponseRedirect

ALLOWED = ('/manage/logout/', '/manage/jsi18n/')


class MustChangePassword:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        u = getattr(request, 'user', None)
        if (u is not None and u.is_authenticated and request.path.startswith('/manage/')
                and not request.path.startswith(ALLOWED)):
            if u.must_change_password:
                return HttpResponseRedirect(f'{settings.SITE_URL}/set-password')
            if u.is_admin and not u.is_superuser:
                return HttpResponseRedirect(f'{settings.SITE_URL}/admin')
        return self.get_response(request)
