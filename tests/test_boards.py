import re

import pytest
from django.contrib import admin
from django.test import Client

from boards.models import Board, BoardGuest, format_code, normalize_code

from .conftest import as_user, client_for, send

pytestmark = pytest.mark.django_db


def create(client, **extra):
    r = send(client, "post", "/api/boards/", {"name": "Sprint", **extra})
    assert r.status_code == 201, r.content
    return r.json()


def test_code_format_helpers():
    assert format_code("1234567890") == "123-4567-890"
    assert normalize_code("123-4567-890") == normalize_code("123 4567 890") == "1234567890"
    assert normalize_code("123-456") is None
    assert normalize_code("12345678901") is None


def test_create_board_with_members(owner, bob):
    c = as_user(owner)
    b = create(c, description="Q1 plan", member_ids=[bob.pk])
    assert re.fullmatch(r"\d{3}-\d{4}-\d{3}", b["code"])
    assert b["role"] == "owner" and b["member_count"] == 2
    assert len(b["passkey"]) == 8
    assert {m["user"]["username"]: m["role"] for m in b["members"]} == {"olive": "owner", "bob": "member"}

    # bob sees it, without the passkey
    bc = as_user(bob)
    assert [x["name"] for x in bc.get("/api/boards/").json()] == ["Sprint"]
    detail = bc.get(f"/api/boards/{b['id']}").json()
    assert detail["role"] == "member" and detail["passkey"] is None
    # only the owner may edit
    assert send(bc, "patch", f"/api/boards/{b['id']}", {"name": "x"}).status_code == 403


def test_non_member_cannot_see_board(owner, bob):
    b = create(as_user(owner))
    assert as_user(bob).get(f"/api/boards/{b['id']}").status_code == 404
    assert as_user(bob).get("/api/boards/").json() == []


def test_available_users_and_inactive_rejected(owner, bob, django_user_model):
    ghost = django_user_model.objects.create_user("ghost", password="Ghost-pass-123", is_active=False)
    c = as_user(owner)
    names = [u["username"] for u in c.get("/api/boards/users").json()]
    assert "bob" in names and "ghost" not in names
    assert set(c.get("/api/boards/users?search=bo").json()[0]) == {"id", "username", "name", "email"}
    r = send(c, "post", "/api/boards/", {"name": "x", "member_ids": [ghost.pk]})
    assert r.status_code == 422


def test_owner_manages_members_and_member_can_leave(owner, bob, django_user_model):
    carl = django_user_model.objects.create_user("carl", password="Carl-pass-123")
    c = as_user(owner)
    b = create(c)
    r = send(c, "post", f"/api/boards/{b['id']}/members", {"user_ids": [bob.pk, carl.pk]})
    assert r.json()["member_count"] == 3
    assert c.delete(f"/api/boards/{b['id']}/members/{owner.pk}").status_code == 400
    assert as_user(bob).delete(f"/api/boards/{b['id']}/members/{carl.pk}").status_code == 403
    assert as_user(bob).delete(f"/api/boards/{b['id']}/members/{bob.pk}").status_code == 204
    assert c.delete(f"/api/boards/{b['id']}/members/{carl.pk}").status_code == 204
    assert c.get(f"/api/boards/{b['id']}").json()["member_count"] == 1


def test_guest_join_with_name_and_email(owner):
    b = create(as_user(owner), passkey="tiger42")
    anon = Client()
    r = send(anon, "post", "/api/boards/join/check", {"code": b["code"], "passkey": "TIGER42"})
    assert r.status_code == 200 and r.json() == {"board_id": b["id"], "name": "Sprint", "allow_anonymous": False}

    r = send(anon, "post", "/api/boards/join", {"code": b["code"].replace("-", ""), "passkey": "tiger42",
                                                "name": "Gail", "email": "GAIL@Example.com"})
    assert r.status_code == 201, r.content
    body = r.json()
    assert body["token"].startswith("bgt_") and body["guest"]["email"] == "gail@example.com"

    g = client_for(body["token"])
    view = g.get(f"/api/boards/{b['id']}/view").json()
    assert view["viewer"] == {"kind": "guest", "name": "Gail", "role": None, "is_anonymous": False}
    assert view["code"] == b["code"]
    # a guest token only opens its own board, and none of the member endpoints
    other = create(as_user(owner))
    assert g.get(f"/api/boards/{other['id']}/view").status_code == 404
    assert g.get("/api/boards/").status_code == 401
    assert g.get("/api/auth/me").status_code == 401


def test_guest_join_validation(owner):
    b = create(as_user(owner))
    base = {"code": b["code"], "passkey": b["passkey"]}
    r = send(Client(), "post", "/api/boards/join", {**base, "name": "", "email": "nope"})
    assert r.status_code == 422 and set(r.json()["detail"]) == {"name", "email"}
    r = send(Client(), "post", "/api/boards/join", {**base, "anonymous": True})
    assert r.status_code == 403 and "anonymous" in r.json()["detail"]


def test_wrong_code_or_passkey_look_the_same(owner):
    b = create(as_user(owner))
    wrong_key = send(Client(), "post", "/api/boards/join/check", {"code": b["code"], "passkey": "WRONG1"})
    no_board = send(Client(), "post", "/api/boards/join/check", {"code": "000-0000-000", "passkey": "WRONG1"})
    bad_format = send(Client(), "post", "/api/boards/join/check", {"code": "12-34", "passkey": "WRONG1"})
    assert wrong_key.status_code == no_board.status_code == bad_format.status_code == 403
    assert wrong_key.json() == no_board.json() == bad_format.json()


def test_anonymous_guest_and_owner_switching_it_off(owner):
    c = as_user(owner)
    b = create(c, allow_anonymous=True)
    r = send(Client(), "post", "/api/boards/join", {"code": b["code"], "passkey": b["passkey"], "anonymous": True})
    assert r.status_code == 201
    token = r.json()["token"]
    assert r.json()["guest"]["display_name"].startswith("Anonymous-")
    g = client_for(token)
    assert g.get(f"/api/boards/{b['id']}/view").json()["viewer"]["is_anonymous"] is True

    send(c, "patch", f"/api/boards/{b['id']}", {"allow_anonymous": False})
    assert g.get(f"/api/boards/{b['id']}/view").status_code == 401  # locked out immediately


def test_disabling_code_login_blocks_joins_and_guests(owner):
    c = as_user(owner)
    b = create(c)
    token = send(Client(), "post", "/api/boards/join",
                 {"code": b["code"], "passkey": b["passkey"], "name": "G", "email": "g@example.com"}).json()["token"]
    send(c, "patch", f"/api/boards/{b['id']}", {"allow_code_login": False})
    assert client_for(token).get(f"/api/boards/{b['id']}/view").status_code == 401
    r = send(Client(), "post", "/api/boards/join/check", {"code": b["code"], "passkey": b["passkey"]})
    assert r.status_code == 403


def test_passkey_change_and_guest_management(owner):
    c = as_user(owner)
    b = create(c)
    token = send(Client(), "post", "/api/boards/join",
                 {"code": b["code"], "passkey": b["passkey"], "name": "G", "email": "g@example.com"}).json()["token"]
    r = send(c, "post", f"/api/boards/{b['id']}/passkey", {"passkey": "newkey9"})
    assert r.json() == {"passkey": "NEWKEY9"}
    assert c.get(f"/api/boards/{b['id']}").json()["passkey"] == "NEWKEY9"
    assert send(Client(), "post", "/api/boards/join/check", {"code": b["code"], "passkey": b["passkey"]}).status_code == 403
    assert client_for(token).get(f"/api/boards/{b['id']}/view").status_code == 200  # kept by default

    guests = c.get(f"/api/boards/{b['id']}/guests").json()
    assert [x["display_name"] for x in guests] == ["G"]
    send(c, "post", f"/api/boards/{b['id']}/passkey", {"revoke_guests": True})
    assert client_for(token).get(f"/api/boards/{b['id']}/view").status_code == 401


def test_signed_in_user_joins_by_code(owner, bob):
    b = create(as_user(owner))
    bc = as_user(bob)
    r = send(bc, "post", "/api/boards/join/member", {"code": b["code"], "passkey": "bad"})
    assert r.status_code == 403
    r = send(bc, "post", "/api/boards/join/member", {"code": b["code"], "passkey": b["passkey"]})
    assert r.status_code == 200 and r.json()["role"] == "member"
    assert bc.get(f"/api/boards/{b['id']}/view").json()["viewer"]["kind"] == "member"


def test_guest_leave_and_delete_board(owner):
    c = as_user(owner)
    b = create(c)
    token = send(Client(), "post", "/api/boards/join",
                 {"code": b["code"], "passkey": b["passkey"], "name": "G", "email": "g@example.com"}).json()["token"]
    assert client_for(token).post("/api/boards/leave").status_code == 204
    assert client_for(token).get(f"/api/boards/{b['id']}/view").status_code == 401
    assert c.delete(f"/api/boards/{b['id']}").status_code == 204
    assert not Board.objects.exists() and not BoardGuest.objects.exists()


def test_passkey_stored_hashed_and_encrypted(owner):
    b = create(as_user(owner), passkey="secret77")
    board = Board.objects.get(pk=b["id"])
    assert "SECRET77" not in board.passkey_hash and "SECRET77" not in board.passkey_encrypted
    assert board.reveal_passkey() == "SECRET77"


def test_board_admin_registered(owner):
    assert admin.site.is_registered(Board)
    owner.is_staff = owner.is_superuser = True
    owner.save()
    c = Client()
    c.force_login(owner)
    b = create(as_user(owner))
    assert c.get("/admin/boards/board/").status_code == 200
    assert c.get(f"/admin/boards/board/{b['id']}/change/").status_code == 200
