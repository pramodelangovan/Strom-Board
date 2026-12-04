"""APIBase provides /admin/ and /api/ (apps with an api.py `router` are mounted
automatically). Add project-only URLs (non-API pages, webhooks...) here."""

from apibase.urls import urlpatterns as base_urlpatterns

urlpatterns = [
    *base_urlpatterns,
]
