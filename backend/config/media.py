"""Uploaded files on a development machine. Unlike Django's own view it answers range requests, so videos can be moved along.
On a live server the web server (such as nginx) serves /media/ instead."""
import mimetypes
import re
from pathlib import Path

from django.conf import settings
from django.http import FileResponse, Http404, HttpResponse, StreamingHttpResponse
from django.utils._os import safe_join


def read(f, left, size=256 * 1024):
    with f:
        while left > 0 and (data := f.read(min(size, left))):
            left -= len(data)
            yield data


def media(request, path):
    full = Path(safe_join(settings.MEDIA_ROOT, path))
    if not full.is_file():
        raise Http404
    size, kind = full.stat().st_size, mimetypes.guess_type(full.name)[0] or 'application/octet-stream'
    m = re.fullmatch(r'bytes=(\d*)-(\d*)', request.headers.get('Range', ''))
    if not m or not any(m.groups()):
        r = FileResponse(full.open('rb'), content_type=kind)
    else:
        a, b = m.groups()
        start, end = (int(a), min(int(b), size - 1) if b else size - 1) if a else (max(0, size - int(b)), size - 1)
        if start > end:
            return HttpResponse(status=416, headers={'Content-Range': f'bytes */{size}'})
        f = full.open('rb')
        f.seek(start)
        r = StreamingHttpResponse(read(f, end - start + 1), status=206, content_type=kind,
                                  headers={'Content-Range': f'bytes {start}-{end}/{size}', 'Content-Length': str(end - start + 1)})
    r['Accept-Ranges'] = 'bytes'
    r['X-Content-Type-Options'] = 'nosniff'
    return r
