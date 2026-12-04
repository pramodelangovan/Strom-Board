import pytest

from boards.models import Board, BoardGuest

from .conftest import as_user, client_for, send

pytestmark = pytest.mark.django_db


@pytest.fixture
def board(owner, bob):
    b = Board.objects.create(name="Canvas", owner=owner, allow_anonymous=True)
    b.memberships.create(user=owner, role="owner")
    b.memberships.create(user=bob, role="member")
    return b


def url(board, tail=""):
    return f"/api/boards/{board.pk}/elements{tail}"


def push(client, board, upserts=(), deletes=()):
    r = send(client, "post", url(board), {"upserts": list(upserts), "deletes": list(deletes)})
    assert r.status_code == 200, r.content
    return r.json()


def sticky(eid="sticky-001", **data):
    return {"id": eid, "kind": "sticky", "z": 1, "data": {"x": 0, "y": 0, "w": 200, "h": 200, "html": "hi", **data}}


def poll(eid="poll-0001", multiple=False):
    return {"id": eid, "kind": "poll", "data": {
        "question": "Lunch?", "multiple": multiple,
        "options": [{"id": "a", "text": "Pizza"}, {"id": "b", "text": "Sushi"}, {"id": "c", "text": "Tacos"}],
    }}


def test_sync_create_update_delete(owner, bob, board):
    oc, bc = as_user(owner), as_user(bob)
    start = bc.get(url(board)).json()
    assert start == {"cursor": 0, "elements": []}

    r = push(oc, board, [sticky()])
    assert r["cursor"] == 1 and r["elements"][0]["author"] == "Olive"

    changes = bc.get(url(board, "?since=0")).json()
    assert changes["cursor"] == 1 and changes["elements"][0]["data"]["html"] == "hi"

    push(bc, board, [sticky(html="edited")])
    since1 = bc.get(url(board, "?since=1")).json()["elements"]
    assert [e["data"]["html"] for e in since1] == ["edited"]
    assert since1[0]["author"] == "Olive"  # author stays the creator

    push(oc, board, deletes=["sticky-001"])
    tomb = bc.get(url(board, "?since=2")).json()["elements"]
    assert tomb[0]["deleted"] is True
    assert bc.get(url(board)).json()["elements"] == []  # full load skips tombstones

    push(oc, board, [sticky(html="restored")])  # undo of a delete
    assert bc.get(url(board)).json()["elements"][0]["data"]["html"] == "restored"


def test_validation(owner, board):
    c = as_user(owner)
    bad = [
        {"id": "x", "kind": "sticky", "data": {}},  # id too short
        {"id": "good-id-1", "kind": "virus", "data": {}},
        {"id": "good-id-2", "kind": "text", "data": {"html": "x" * 300_000}},
    ]
    for item in bad:
        r = send(c, "post", url(board), {"upserts": [item]})
        assert r.status_code in (413, 422), (item["id"], r.status_code)
    push(c, board, [sticky()])
    r = send(c, "post", url(board), {"upserts": [{**sticky(), "kind": "text"}]})
    assert r.status_code == 409


def test_guests_and_outsiders(owner, board, django_user_model):
    guest, raw = BoardGuest.issue(board, name="Gina", email="g@example.com")
    gc = client_for(raw)
    r = push(gc, board, [sticky("guest-note")])
    assert r["elements"][0]["author"] == "Gina"
    assert len(as_user(owner).get(url(board)).json()["elements"]) == 1

    other = Board.objects.create(name="Other", owner=owner)
    assert gc.get(f"/api/boards/{other.pk}/elements").status_code == 404
    stranger = django_user_model.objects.create_user("eve", password="Eve-pass-1234")
    assert as_user(stranger).get(url(board)).status_code == 404

    board.allow_code_login = False
    board.save()
    assert gc.get(url(board)).status_code == 401


def test_poll_votes(owner, bob, board):
    oc, bc = as_user(owner), as_user(bob)
    push(oc, board, [poll()])
    r = send(bc, "post", url(board, "/poll-0001/vote"), {"choices": ["a"]})
    assert r.status_code == 200 and r.json()["poll"] == {"counts": {"a": 1}, "total": 1, "mine": ["a"]}
    assert send(bc, "post", url(board, "/poll-0001/vote"), {"choices": ["a", "b"]}).status_code == 422
    assert send(bc, "post", url(board, "/poll-0001/vote"), {"choices": ["zzz"]}).status_code == 422

    send(oc, "post", url(board, "/poll-0001/vote"), {"choices": ["b"]})
    send(bc, "post", url(board, "/poll-0001/vote"), {"choices": ["b"]})  # change vote
    mine = oc.get(url(board)).json()["elements"][0]["poll"]
    assert mine == {"counts": {"b": 2}, "total": 2, "mine": ["b"]}

    send(bc, "post", url(board, "/poll-0001/vote"), {"choices": []})  # withdraw
    assert oc.get(url(board)).json()["elements"][0]["poll"]["total"] == 1

    push(oc, board, [poll("poll-0002", multiple=True)])
    r = send(bc, "post", url(board, "/poll-0002/vote"), {"choices": ["a", "c"]})
    assert r.json()["poll"]["counts"] == {"a": 1, "c": 1}

    closed = poll()
    closed["data"]["closed"] = True
    push(oc, board, [closed])
    assert send(bc, "post", url(board, "/poll-0001/vote"), {"choices": ["a"]}).status_code == 409


def test_comment_replies_survive_edits(owner, bob, board):
    oc, bc = as_user(owner), as_user(bob)
    comment = {"id": "comment-01", "kind": "comment", "data": {"x": 5, "y": 5, "text": "Check this", "replies": [
        {"id": "forged", "author": "Mallory", "text": "fake"}]}}
    push(oc, board, [comment])
    assert "replies" not in oc.get(url(board)).json()["elements"][0]["data"]  # clients can't write replies

    r = send(bc, "post", url(board, "/comment-01/replies"), {"text": "  Looks good  "})
    assert r.status_code == 200
    replies = r.json()["data"]["replies"]
    assert [(x["author"], x["text"]) for x in replies] == [("bob", "Looks good")]

    # the owner edits the comment with a stale copy: the reply must survive
    comment["data"] = {"x": 9, "y": 9, "text": "Check this again"}
    push(oc, board, [comment])
    data = bc.get(url(board)).json()["elements"][0]["data"]
    assert data["text"] == "Check this again" and len(data["replies"]) == 1
    assert send(bc, "post", url(board, "/missing-01/replies"), {"text": "hi"}).status_code == 404
