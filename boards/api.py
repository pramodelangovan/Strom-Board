"""Boards API, mounted automatically at /api/boards/ by APIBase.

Members authenticate with their normal user token; guests use the board-scoped
``bgt_`` token returned by ``POST /api/boards/join``.
"""

from datetime import datetime

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from ninja import Router, Schema, Status
from ninja.errors import HttpError
from ninja.security import HttpBearer
from ninja.throttling import AnonRateThrottle, UserRateThrottle
from pydantic import Field

from apibase.api.security import SessionAuth, TokenAuth

from .models import Board, BoardGuest, BoardMember, normalize_code

User = get_user_model()
router = Router(tags=["Boards"])

INVALID_JOIN = "Invalid board ID or passkey."


# ---- auth -----------------------------------------------------------------------------


class GuestAuth(HttpBearer):
    """Board-scoped guest token from /join."""

    def authenticate(self, request, token):
        guest = BoardGuest.lookup(token)
        if guest is not None:
            request.board_guest = guest
        return guest


USER_AUTH = [TokenAuth(), SessionAuth()]
USER_OR_GUEST = [TokenAuth(), GuestAuth(), SessionAuth()]


def _user(request):
    auth = request.auth
    if isinstance(auth, BoardGuest):
        raise HttpError(403, "Guests can only open the board they joined.")
    return auth


# ---- schemas --------------------------------------------------------------------------


class UserRef(Schema):
    id: int
    username: str
    name: str
    email: str


class MemberOut(Schema):
    user: UserRef
    role: str
    added_at: datetime


class BoardOut(Schema):
    id: int
    name: str
    description: str
    code: str = Field(description="Board ID, formatted 000-0000-000")
    owner: UserRef
    role: str | None = None
    member_count: int
    allow_code_login: bool
    allow_anonymous: bool
    created_at: datetime
    updated_at: datetime


class BoardDetail(BoardOut):
    members: list[MemberOut]
    passkey: str | None = Field(None, description="Only returned to the owner")
    guest_count: int


class BoardCreate(Schema):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field("", max_length=2000)
    member_ids: list[int] = []
    allow_code_login: bool = True
    allow_anonymous: bool = False
    passkey: str | None = Field(None, min_length=4, max_length=32, description="Omit to generate one")


class BoardUpdate(Schema):
    name: str | None = Field(None, min_length=1, max_length=120)
    description: str | None = Field(None, max_length=2000)
    allow_code_login: bool | None = None
    allow_anonymous: bool | None = None


class MembersIn(Schema):
    user_ids: list[int]


class PasskeyIn(Schema):
    passkey: str | None = Field(None, min_length=4, max_length=32, description="Omit to generate one")
    revoke_guests: bool = Field(False, description="Also sign out everyone who joined with the old passkey")


class PasskeyOut(Schema):
    passkey: str


class CodeIn(Schema):
    code: str = Field(max_length=20)
    passkey: str = Field(max_length=64)


class JoinCheckOut(Schema):
    board_id: int
    name: str
    allow_anonymous: bool


class JoinIn(CodeIn):
    name: str = Field("", max_length=80)
    email: str = Field("", max_length=254)
    anonymous: bool = False


class GuestOut(Schema):
    id: int
    display_name: str
    email: str
    is_anonymous: bool
    created_at: datetime
    last_seen_at: datetime | None


class JoinOut(Schema):
    token: str
    expires_at: datetime
    board_id: int
    board_name: str
    guest: GuestOut


class Viewer(Schema):
    kind: str  # "member" | "guest"
    name: str
    role: str | None = None
    is_anonymous: bool = False


class BoardView(Schema):
    id: int
    name: str
    description: str
    code: str
    viewer: Viewer
    member_count: int
    guest_count: int


# ---- helpers --------------------------------------------------------------------------


def user_ref(user) -> dict:
    return {"id": user.pk, "username": user.username, "name": user.get_full_name() or user.username,
            "email": user.email}


def board_out(board: Board, role: str | None) -> dict:
    count = getattr(board, "n_members", None)
    return {
        "id": board.pk,
        "name": board.name,
        "description": board.description,
        "code": board.display_code,
        "owner": user_ref(board.owner),
        "role": role,
        "member_count": board.memberships.count() if count is None else count,
        "allow_code_login": board.allow_code_login,
        "allow_anonymous": board.allow_anonymous,
        "created_at": board.created_at,
        "updated_at": board.updated_at,
    }


def _detail(board: Board, user) -> dict:
    role = board.role_for(user)
    members = [
        {"user": user_ref(m.user), "role": m.role, "added_at": m.added_at}
        for m in board.memberships.select_related("user").order_by("-role", "user__username")
    ]
    return {
        **board_out(board, role),
        "members": members,
        "passkey": board.reveal_passkey() if role == BoardMember.ROLE_OWNER else None,
        "guest_count": board.guests.count(),
    }


def _member_board(request, board_id: int) -> Board:
    board = get_object_or_404(Board.objects.select_related("owner"), pk=board_id)
    if board.role_for(_user(request)) is None:
        raise HttpError(404, "Not found")  # don't reveal boards you can't see
    return board


def _owned_board(request, board_id: int) -> Board:
    board = _member_board(request, board_id)
    if board.owner_id != request.auth.pk:
        raise HttpError(403, "Only the board owner can do this.")
    return board


def _active_users(ids: list[int]):
    users = list(User.objects.filter(pk__in=ids, is_active=True))
    if len(users) != len(set(ids)):
        raise HttpError(422, "One or more users do not exist or are inactive.")
    return users


def _find_by_code(payload: CodeIn) -> Board:
    code = normalize_code(payload.code)
    board = Board.objects.filter(code=code).first() if code else None
    if board is None or not board.allow_code_login or not board.check_passkey(payload.passkey):
        raise HttpError(403, INVALID_JOIN)
    return board


# ---- member endpoints -----------------------------------------------------------------


@router.get("/", response=list[BoardOut], auth=USER_AUTH, url_name="boards_list")
def list_boards(request, search: str | None = None):
    """Boards you own or are a member of."""
    user = _user(request)
    qs = (
        Board.objects.filter(memberships__user=user)
        .select_related("owner")
        .annotate(n_members=Count("memberships", distinct=True))
    )
    if search:
        qs = qs.filter(Q(name__icontains=search) | Q(code__contains="".join(c for c in search if c.isdigit()) or "~"))
    roles = dict(BoardMember.objects.filter(user=user).values_list("board_id", "role"))
    return [board_out(board, roles.get(board.pk)) for board in qs.distinct()]


@router.post("/", response={201: BoardDetail}, auth=USER_AUTH, url_name="boards_create")
def create_board(request, payload: BoardCreate):
    """Create a board. You become its owner; ``member_ids`` are added as members."""
    user = _user(request)
    extra = [u for u in _active_users(payload.member_ids) if u.pk != user.pk]
    with transaction.atomic():
        board = Board(
            name=payload.name.strip(),
            description=payload.description.strip(),
            owner=user,
            allow_code_login=payload.allow_code_login,
            allow_anonymous=payload.allow_anonymous,
        )
        board.set_passkey(payload.passkey)
        board.save()
        BoardMember.objects.create(board=board, user=user, role=BoardMember.ROLE_OWNER)
        BoardMember.objects.bulk_create(BoardMember(board=board, user=u) for u in extra)
    return Status(201, _detail(board, user))


@router.get("/users", response=list[UserRef], auth=USER_AUTH, url_name="boards_users")
def available_users(request, search: str | None = None, limit: int = 50):
    """Active users you can add to a board (minimal fields only)."""
    _user(request)
    qs = User.objects.filter(is_active=True).order_by("username")
    if search:
        qs = qs.filter(
            Q(username__icontains=search) | Q(first_name__icontains=search)
            | Q(last_name__icontains=search) | Q(email__icontains=search)
        )
    return [user_ref(u) for u in qs[: max(1, min(limit, 200))]]


@router.post("/join/member", response=BoardOut, auth=USER_AUTH, url_name="boards_join_member",
             throttle=[UserRateThrottle("10/m")])
def join_as_member(request, payload: CodeIn):
    """Signed-in users: join a board with its ID and passkey to become a member."""
    user = _user(request)
    board = _find_by_code(payload)
    BoardMember.objects.get_or_create(board=board, user=user)
    return board_out(board, board.role_for(user))


@router.get("/{int:board_id}", response=BoardDetail, auth=USER_AUTH, url_name="boards_detail")
def get_board(request, board_id: int):
    board = _member_board(request, board_id)
    return _detail(board, request.auth)


@router.patch("/{int:board_id}", response=BoardDetail, auth=USER_AUTH, url_name="boards_update")
def update_board(request, board_id: int, payload: BoardUpdate):
    board = _owned_board(request, board_id)
    for key, value in payload.dict(exclude_unset=True).items():
        if value is not None:
            setattr(board, key, value.strip() if isinstance(value, str) else value)
    board.save()
    return _detail(board, request.auth)


@router.delete("/{int:board_id}", response={204: None}, auth=USER_AUTH, url_name="boards_delete")
def delete_board(request, board_id: int):
    _owned_board(request, board_id).delete()
    return Status(204, None)


@router.post("/{int:board_id}/members", response=BoardDetail, auth=USER_AUTH, url_name="boards_members_add")
def add_members(request, board_id: int, payload: MembersIn):
    board = _owned_board(request, board_id)
    existing = set(board.memberships.values_list("user_id", flat=True))
    BoardMember.objects.bulk_create(
        BoardMember(board=board, user=u) for u in _active_users(payload.user_ids) if u.pk not in existing
    )
    board.save(update_fields=["updated_at"])
    return _detail(board, request.auth)


@router.delete("/{int:board_id}/members/{int:user_id}", response={204: None}, auth=USER_AUTH,
               url_name="boards_members_remove")
def remove_member(request, board_id: int, user_id: int):
    """Owner removes a member, or a member leaves (their own user id)."""
    board = _member_board(request, board_id)
    me = request.auth
    if user_id == board.owner_id:
        raise HttpError(400, "The owner can't be removed from their board.")
    if me.pk != board.owner_id and me.pk != user_id:
        raise HttpError(403, "Only the board owner can remove other members.")
    get_object_or_404(BoardMember, board=board, user_id=user_id).delete()
    return Status(204, None)


@router.post("/{int:board_id}/passkey", response=PasskeyOut, auth=USER_AUTH, url_name="boards_passkey")
def change_passkey(request, board_id: int, payload: PasskeyIn):
    """Set a new passkey (or generate one). Existing guests keep access unless ``revoke_guests``."""
    board = _owned_board(request, board_id)
    raw = board.set_passkey(payload.passkey)
    board.save()
    if payload.revoke_guests:
        board.guests.all().delete()
    return {"passkey": raw}


@router.get("/{int:board_id}/guests", response=list[GuestOut], auth=USER_AUTH, url_name="boards_guests")
def list_guests(request, board_id: int):
    return _owned_board(request, board_id).guests.all()


@router.delete("/{int:board_id}/guests/{int:guest_id}", response={204: None}, auth=USER_AUTH,
               url_name="boards_guests_remove")
def remove_guest(request, board_id: int, guest_id: int):
    board = _owned_board(request, board_id)
    get_object_or_404(BoardGuest, pk=guest_id, board=board).delete()
    return Status(204, None)


# ---- guest / shared endpoints ---------------------------------------------------------


@router.post("/join/check", response=JoinCheckOut, auth=None, url_name="boards_join_check",
             throttle=[AnonRateThrottle("20/m")])
def join_check(request, payload: CodeIn):
    """Step 1 of joining: verify ID + passkey and learn whether anonymous entry is allowed."""
    board = _find_by_code(payload)
    return {"board_id": board.pk, "name": board.name, "allow_anonymous": board.allow_anonymous}


@router.post("/join", response={201: JoinOut}, auth=None, url_name="boards_join",
             throttle=[AnonRateThrottle("10/m")])
def join_as_guest(request, payload: JoinIn):
    """Step 2: enter the board as a guest, with name + email or anonymously."""
    board = _find_by_code(payload)
    if payload.anonymous:
        if not board.allow_anonymous:
            raise HttpError(403, "This board doesn't allow anonymous guests. Enter your name and email.")
        guest, raw = BoardGuest.issue(board, anonymous=True)
    else:
        name, email = payload.name.strip(), payload.email.strip().lower()
        errors = {}
        if not name:
            errors["name"] = ["Enter your name."]
        try:
            validate_email(email)
        except ValidationError:
            errors["email"] = ["Enter a valid email address."]
        if errors:
            raise ValidationError(errors)
        guest, raw = BoardGuest.issue(board, name=name, email=email)
    return Status(201, {
        "token": raw,
        "expires_at": guest.expires_at,
        "board_id": board.pk,
        "board_name": board.name,
        "guest": guest,
    })


@router.get("/{int:board_id}/view", response=BoardView, auth=USER_OR_GUEST, url_name="boards_view")
def view_board(request, board_id: int):
    """What the board page needs. Works for members and for guests of this board."""
    auth = request.auth
    if isinstance(auth, BoardGuest):
        if auth.board_id != board_id:
            raise HttpError(404, "Not found")
        board = auth.board
        viewer = {"kind": "guest", "name": auth.display_name, "is_anonymous": auth.is_anonymous}
    else:
        board = _member_board(request, board_id)
        viewer = {"kind": "member", "name": auth.get_full_name() or auth.username, "role": board.role_for(auth)}
    return {
        "id": board.pk,
        "name": board.name,
        "description": board.description,
        "code": board.display_code,
        "viewer": viewer,
        "member_count": board.memberships.count(),
        "guest_count": board.guests.count(),
    }


@router.post("/leave", response={204: None}, auth=[GuestAuth()], url_name="boards_guest_leave")
def guest_leave(request):
    """Guests: end your board session (deletes your guest token)."""
    request.auth.delete()
    return Status(204, None)


# ---- whiteboard canvas (boards/canvas_api.py) ------------------------------------------

from .canvas_api import router as canvas_router  # noqa: E402

router.add_router("/", canvas_router)
