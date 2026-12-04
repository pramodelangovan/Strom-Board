"""Boards, their members, and code+passkey guests.

* A board has a unique 10-digit ID (stored as digits, shown as ``000-0000-000``)
  and a passkey. The passkey is stored as a hash (for checking) and encrypted
  (so the owner can view it again), using APIBase's token encryption key.
* Members are registered users. The owner is always a member with role "owner".
* Guests join with board ID + passkey, either with name + email or anonymously
  (if the owner allows it), and get a board-scoped ``bgt_`` token.
"""

import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth.hashers import check_password, make_password
from django.db import models
from django.utils import timezone

from apibase import token_crypto

PASSKEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # no 0/O/1/I to avoid misreading
GUEST_TOKEN_PREFIX = "bgt_"
GUEST_TTL_DAYS = 7


def generate_code() -> str:
    return "".join(secrets.choice("0123456789") for _ in range(10))


def format_code(code: str) -> str:
    return f"{code[:3]}-{code[3:7]}-{code[7:]}"


def normalize_code(raw: str) -> str | None:
    """Accept ``000-0000-000``, ``0000000000`` or spaced input; return 10 digits or None."""
    digits = "".join(ch for ch in raw if ch.isdigit())
    return digits if len(digits) == 10 and len(raw.strip()) <= 14 else None


def normalize_passkey(raw: str) -> str:
    return raw.strip().upper()


def generate_passkey(length: int = 8) -> str:
    return "".join(secrets.choice(PASSKEY_ALPHABET) for _ in range(length))


def _hash(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


class Board(models.Model):
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="owned_boards")
    code = models.CharField(max_length=10, unique=True, editable=False)
    passkey_hash = models.CharField(max_length=128, editable=False)
    passkey_encrypted = models.TextField(blank=True, editable=False)
    allow_code_login = models.BooleanField(
        default=True, help_text="People can join with the board ID and passkey."
    )
    allow_anonymous = models.BooleanField(
        default=False, help_text="Guests may join without giving a name and email."
    )
    members = models.ManyToManyField(
        settings.AUTH_USER_MODEL, through="BoardMember", related_name="boards", blank=True
    )
    revision = models.BigIntegerField(
        default=0, editable=False, help_text="Bumped on every canvas change; clients sync from it."
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return f"{self.name} ({self.display_code})"

    @property
    def display_code(self) -> str:
        return format_code(self.code) if self.code else ""

    def set_passkey(self, raw: str | None = None) -> str:
        raw = normalize_passkey(raw) if raw else generate_passkey()
        self.passkey_hash = make_password(raw)
        self.passkey_encrypted = token_crypto.encrypt(raw)
        return raw

    def check_passkey(self, raw: str) -> bool:
        return check_password(normalize_passkey(raw), self.passkey_hash)

    def reveal_passkey(self) -> str | None:
        return token_crypto.decrypt(self.passkey_encrypted)

    def save(self, *args, **kwargs):
        if not self.code:
            for _ in range(20):
                code = generate_code()
                if not Board.objects.filter(code=code).exists():
                    self.code = code
                    break
            else:  # pragma: no cover - 10^10 space
                raise RuntimeError("Could not allocate a unique board ID")
        if not self.passkey_hash:
            self.set_passkey()
        super().save(*args, **kwargs)

    def role_for(self, user) -> str | None:
        if not getattr(user, "is_authenticated", False):
            return None
        if self.owner_id == user.pk:
            return BoardMember.ROLE_OWNER
        m = self.memberships.filter(user=user).only("role").first()
        return m.role if m else None


class BoardMember(models.Model):
    ROLE_OWNER = "owner"
    ROLE_MEMBER = "member"
    ROLE_CHOICES = [(ROLE_OWNER, "Owner"), (ROLE_MEMBER, "Member")]

    board = models.ForeignKey(Board, on_delete=models.CASCADE, related_name="memberships")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="board_memberships")
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default=ROLE_MEMBER)
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["board", "user"], name="unique_board_member")]
        ordering = ["added_at"]

    def __str__(self):
        return f"{self.user} @ {self.board.name} ({self.role})"


class BoardGuest(models.Model):
    """Someone who joined with board ID + passkey, without a user account."""

    board = models.ForeignKey(Board, on_delete=models.CASCADE, related_name="guests")
    display_name = models.CharField(max_length=80)
    email = models.EmailField(blank=True)
    is_anonymous = models.BooleanField(default=False)
    token_prefix = models.CharField(max_length=12, editable=False)
    token_hash = models.CharField(max_length=64, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    last_seen_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField()

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.display_name} @ {self.board.name}"

    @classmethod
    def issue(cls, board, *, name: str = "", email: str = "", anonymous: bool = False):
        raw = GUEST_TOKEN_PREFIX + secrets.token_urlsafe(32)
        if anonymous:
            name = f"Anonymous-{secrets.choice(PASSKEY_ALPHABET)}{secrets.randbelow(900) + 100}"
            email = ""
        guest = cls.objects.create(
            board=board,
            display_name=name,
            email=email,
            is_anonymous=anonymous,
            token_prefix=raw[:12],
            token_hash=_hash(raw),
            expires_at=timezone.now() + timedelta(days=GUEST_TTL_DAYS),
        )
        return guest, raw

    @classmethod
    def lookup(cls, raw: str):
        if not raw.startswith(GUEST_TOKEN_PREFIX):
            return None
        guest = cls.objects.select_related("board").filter(token_hash=_hash(raw)).first()
        if guest is None or guest.expires_at <= timezone.now():
            return None
        board = guest.board
        # owner switching settings off immediately locks guests out
        if not board.allow_code_login or (guest.is_anonymous and not board.allow_anonymous):
            return None
        now = timezone.now()
        if guest.last_seen_at is None or now - guest.last_seen_at > timedelta(minutes=1):
            cls.objects.filter(pk=guest.pk).update(last_seen_at=now)
        return guest


class BoardElement(models.Model):
    """One object on a board's whiteboard canvas (stroke, text, sticky, shape, ...).

    ``eid`` is chosen by the client so it can draw offline-first; ``data`` holds the
    kind-specific fields. Every write stamps ``rev`` with the board's next revision,
    and clients pull ``rev > cursor`` to stay in sync. Deletes are tombstones
    (``deleted=True``) so other clients learn about them.
    """

    KINDS = [
        ("stroke", "Pen stroke"),
        ("text", "Text box"),
        ("sticky", "Sticky note"),
        ("comment", "Comment"),
        ("poll", "Poll"),
        ("shape", "Shape"),
        ("connector", "Connector"),
        ("diagram", "draw.io diagram"),
    ]

    board = models.ForeignKey(Board, on_delete=models.CASCADE, related_name="elements")
    eid = models.CharField("element id", max_length=40)
    kind = models.CharField(max_length=16, choices=KINDS)
    data = models.JSONField(default=dict, blank=True)
    z = models.FloatField(default=0)
    rev = models.BigIntegerField(default=0, editable=False)
    deleted = models.BooleanField(default=False)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    created_by_guest = models.ForeignKey(
        BoardGuest, null=True, blank=True, on_delete=models.SET_NULL, related_name="+"
    )
    author_name = models.CharField(max_length=80, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["z", "id"]
        constraints = [models.UniqueConstraint(fields=["board", "eid"], name="unique_board_element")]
        indexes = [models.Index(fields=["board", "rev"])]

    def __str__(self):
        return f"{self.get_kind_display()} {self.eid} @ {self.board.name}"


class PollVote(models.Model):
    """A viewer's choice(s) on a poll element. ``voter`` is ``u:<user id>`` or ``g:<guest id>``."""

    element = models.ForeignKey(BoardElement, on_delete=models.CASCADE, related_name="votes")
    voter = models.CharField(max_length=24)
    voter_name = models.CharField(max_length=80, blank=True)
    choices = models.JSONField(default=list)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["element", "voter"], name="unique_poll_voter")]
