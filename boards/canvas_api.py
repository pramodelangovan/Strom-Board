"""Whiteboard canvas sync: /api/boards/<id>/elements...

Members and guests of a board can all draw and edit. Clients pull changes with
``GET elements?since=<cursor>`` (every element whose ``rev`` is newer, tombstones
included) and push batches with ``POST elements``. Poll votes and comment replies
have their own endpoints so concurrent viewers never overwrite each other.
"""

import json
import re
import secrets
from datetime import datetime
from typing import Any

from django.db import transaction
from django.utils import timezone
from ninja import Router, Schema
from ninja.errors import HttpError
from pydantic import Field

from .models import Board, BoardElement, BoardGuest, PollVote

router = Router(tags=["Board canvas"])

EID_RE = re.compile(r"^[A-Za-z0-9_-]{6,40}$")
KINDS = {k for k, _ in BoardElement.KINDS}
MAX_DATA_BYTES = 256 * 1024
MAX_DIAGRAM_BYTES = 3 * 1024 * 1024  # draw.io diagrams carry their XML plus an SVG preview
MAX_BATCH = 500
# keys only the server writes (via the vote / reply endpoints); upserts never replace them
PROTECTED_KEYS = ("replies",)


# ---- schemas --------------------------------------------------------------------------


class PollSummary(Schema):
    counts: dict[str, int]
    total: int = Field(description="Number of people who voted")
    mine: list[str]


class ElementOut(Schema):
    id: str
    kind: str
    data: dict[str, Any]
    z: float
    rev: int
    deleted: bool
    author: str
    created_at: datetime
    updated_at: datetime
    poll: PollSummary | None = None


class ElementsOut(Schema):
    cursor: int
    elements: list[ElementOut]


class ElementIn(Schema):
    id: str
    kind: str
    data: dict[str, Any] = {}
    z: float = 0


class BatchIn(Schema):
    upserts: list[ElementIn] = []
    deletes: list[str] = []


class VoteIn(Schema):
    choices: list[str] = Field(description="Option ids. An empty list withdraws your vote.")


class ReplyIn(Schema):
    text: str = Field(min_length=1, max_length=2000)


# ---- helpers --------------------------------------------------------------------------


class Viewer:
    def __init__(self, request, board_id: int):
        from .api import _member_board  # late import: api.py mounts this router

        auth = request.auth
        if isinstance(auth, BoardGuest):
            if auth.board_id != board_id:
                raise HttpError(404, "Not found")
            self.board = auth.board
            self.user, self.guest = None, auth
            self.key, self.name = f"g:{auth.pk}", auth.display_name
        else:
            self.board = _member_board(request, board_id)
            self.user, self.guest = auth, None
            self.key, self.name = f"u:{auth.pk}", auth.get_full_name() or auth.username


def _poll_summaries(elements, viewer_key: str) -> dict[int, dict]:
    ids = [e.pk for e in elements if e.kind == "poll"]
    out: dict[int, dict] = {pk: {"counts": {}, "total": 0, "mine": []} for pk in ids}
    for vote in PollVote.objects.filter(element_id__in=ids):
        summary = out[vote.element_id]
        summary["total"] += 1
        for choice in vote.choices:
            summary["counts"][choice] = summary["counts"].get(choice, 0) + 1
        if vote.voter == viewer_key:
            summary["mine"] = list(vote.choices)
    return out


def _out(elements, viewer: Viewer) -> list[dict]:
    polls = _poll_summaries(elements, viewer.key)
    return [
        {
            "id": e.eid,
            "kind": e.kind,
            "data": e.data,
            "z": e.z,
            "rev": e.rev,
            "deleted": e.deleted,
            "author": e.author_name,
            "created_at": e.created_at,
            "updated_at": e.updated_at,
            "poll": polls.get(e.pk),
        }
        for e in elements
    ]


def _next_rev(board_id: int) -> int:
    """Lock the board row and hand out its next revision (call inside a transaction)."""
    board = Board.objects.select_for_update().only("revision").get(pk=board_id)
    board.revision += 1
    Board.objects.filter(pk=board_id).update(revision=board.revision)
    return board.revision


def _check_element(item: ElementIn) -> None:
    if not EID_RE.match(item.id):
        raise HttpError(422, f"Invalid element id {item.id!r}.")
    if item.kind not in KINDS:
        raise HttpError(422, f"Unknown element kind {item.kind!r}.")
    size = len(json.dumps(item.data, separators=(",", ":")))
    limit = MAX_DIAGRAM_BYTES if item.kind == "diagram" else MAX_DATA_BYTES
    if size > limit:
        raise HttpError(413, f"Element {item.id} is too large ({size // 1024} KB, limit {limit // 1024} KB).")


def _get_element(viewer: Viewer, eid: str, kind: str) -> BoardElement:
    el = (
        BoardElement.objects.select_for_update()
        .filter(board=viewer.board, eid=eid, kind=kind, deleted=False)
        .first()
    )
    if el is None:
        raise HttpError(404, "Not found")
    return el


# ---- endpoints ------------------------------------------------------------------------


def _auth():
    from .api import USER_OR_GUEST

    return USER_OR_GUEST


@router.get("/{int:board_id}/elements", response=ElementsOut, auth=_auth(), url_name="board_elements")
def list_elements(request, board_id: int, since: int = 0):
    """Canvas contents. With ``since`` (a previous ``cursor``), only what changed after it,
    including deleted elements (``deleted: true``)."""
    viewer = Viewer(request, board_id)
    cursor = Board.objects.values_list("revision", flat=True).get(pk=viewer.board.pk)
    qs = BoardElement.objects.filter(board=viewer.board)
    qs = qs.filter(rev__gt=since) if since > 0 else qs.filter(deleted=False)
    return {"cursor": cursor, "elements": _out(list(qs), viewer)}


@router.post("/{int:board_id}/elements", response=ElementsOut, auth=_auth(), url_name="board_elements_batch")
def save_elements(request, board_id: int, payload: BatchIn):
    """Create, update or delete elements in one batch (last write wins per element).
    Re-sending a deleted element's id restores it (used by undo)."""
    viewer = Viewer(request, board_id)
    if len(payload.upserts) + len(payload.deletes) > MAX_BATCH:
        raise HttpError(413, f"At most {MAX_BATCH} changes per batch.")
    for item in payload.upserts:
        _check_element(item)

    with transaction.atomic():
        rev = _next_rev(viewer.board.pk)
        ids = [u.id for u in payload.upserts] + list(payload.deletes)
        existing = {
            e.eid: e for e in BoardElement.objects.select_for_update().filter(board=viewer.board, eid__in=ids)
        }
        changed = []
        for item in payload.upserts:
            el = existing.get(item.id)
            data = dict(item.data)
            if el is None:
                for key in PROTECTED_KEYS:
                    data.pop(key, None)
                el = BoardElement(
                    board=viewer.board, eid=item.id, kind=item.kind,
                    created_by=viewer.user, created_by_guest=viewer.guest, author_name=viewer.name,
                )
                existing[item.id] = el
            else:
                if el.kind != item.kind:
                    raise HttpError(409, f"Element {item.id} is a {el.kind}, not a {item.kind}.")
                for key in PROTECTED_KEYS:
                    data.pop(key, None)
                    if key in el.data:
                        data[key] = el.data[key]
            el.data, el.z, el.rev, el.deleted = data, item.z, rev, False
            el.save()
            changed.append(el)
        for eid in payload.deletes:
            el = existing.get(eid)
            if el is not None and not el.deleted:
                el.deleted, el.rev = True, rev
                el.save(update_fields=["deleted", "rev", "updated_at"])
                changed.append(el)
    return {"cursor": rev, "elements": _out(changed, viewer)}


@router.post("/{int:board_id}/elements/{eid}/vote", response=ElementOut, auth=_auth(), url_name="board_poll_vote")
def vote(request, board_id: int, eid: str, payload: VoteIn):
    """Vote on a poll. Single-choice polls take one option; ``multiple`` polls take several."""
    viewer = Viewer(request, board_id)
    with transaction.atomic():
        el = _get_element(viewer, eid, "poll")
        option_ids = {str(o.get("id")) for o in el.data.get("options", []) if isinstance(o, dict)}
        choices = list(dict.fromkeys(payload.choices))
        if any(c not in option_ids for c in choices):
            raise HttpError(422, "Unknown poll option.")
        if len(choices) > 1 and not el.data.get("multiple"):
            raise HttpError(422, "This poll takes a single choice.")
        if el.data.get("closed"):
            raise HttpError(409, "This poll is closed.")
        if choices:
            PollVote.objects.update_or_create(
                element=el, voter=viewer.key, defaults={"choices": choices, "voter_name": viewer.name}
            )
        else:
            PollVote.objects.filter(element=el, voter=viewer.key).delete()
        el.rev = _next_rev(viewer.board.pk)
        el.save(update_fields=["rev", "updated_at"])
    return _out([el], viewer)[0]


@router.post("/{int:board_id}/elements/{eid}/replies", response=ElementOut, auth=_auth(),
             url_name="board_comment_reply")
def reply(request, board_id: int, eid: str, payload: ReplyIn):
    """Add a reply to a comment thread."""
    viewer = Viewer(request, board_id)
    text = payload.text.strip()
    if not text:
        raise HttpError(422, "Reply can't be empty.")
    with transaction.atomic():
        el = _get_element(viewer, eid, "comment")
        replies = list(el.data.get("replies", []))
        if len(replies) >= 200:
            raise HttpError(409, "This thread is full.")
        replies.append({
            "id": secrets.token_hex(6), "author": viewer.name, "text": text, "at": timezone.now().isoformat(),
        })
        el.data = {**el.data, "replies": replies}
        el.rev = _next_rev(viewer.board.pk)
        el.save(update_fields=["data", "rev", "updated_at"])
    return _out([el], viewer)[0]
