from django.conf import settings
from django.contrib import admin
from django.urls import include, path

from .media import media

urlpatterns = [
    path('manage/', admin.site.urls),  # the Django admin panel
    path('api/', include('learning.api.urls')),
]
if settings.DEBUG:
    urlpatterns += [path('media/<path:path>', media)]
