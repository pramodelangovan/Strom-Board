import json

import pytest
from django.test import Client

from apibase.models import APIToken


@pytest.fixture(autouse=True)
def _fast_tests(settings):
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
    # tests make many join calls; keep throttles from interfering
    from ninja.throttling import SimpleRateThrottle
    SimpleRateThrottle.allow_request = lambda self, request: True


def client_for(token: str) -> Client:
    return Client(headers={"Authorization": f"Bearer {token}"})


def as_user(user) -> Client:
    _, raw = APIToken.issue(user)
    return client_for(raw)


def send(client, method, url, data=None):
    return getattr(client, method)(url, json.dumps(data or {}), content_type="application/json")


@pytest.fixture
def owner(django_user_model):
    return django_user_model.objects.create_user("olive", password="Olive-pass-123", first_name="Olive")


@pytest.fixture
def bob(django_user_model):
    return django_user_model.objects.create_user("bob", password="Bob-pass-1234", email="bob@example.com")
