from django.contrib import admin
from unfold.admin import ModelAdmin, TabularInline

from .models import Board, BoardElement, BoardGuest, BoardMember, PollVote


class MemberInline(TabularInline):
    model = BoardMember
    extra = 0
    autocomplete_fields = ("user",)
    fields = ("user", "role", "added_at")
    readonly_fields = ("added_at",)


class GuestInline(TabularInline):
    model = BoardGuest
    extra = 0
    fields = ("display_name", "email", "is_anonymous", "created_at", "last_seen_at", "expires_at")
    readonly_fields = fields

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Board)
class BoardAdmin(ModelAdmin):
    icon = "dashboard"
    list_display = ("name", "board_id", "owner", "allow_code_login", "allow_anonymous", "updated_at")
    list_filter = ("allow_code_login", "allow_anonymous", "created_at")
    list_filter_submit = True
    search_fields = ("name", "code", "owner__username")
    autocomplete_fields = ("owner",)
    readonly_fields = ("board_id", "created_at", "updated_at")
    fields = ("name", "description", "owner", "board_id", "allow_code_login", "allow_anonymous", "created_at", "updated_at")
    inlines = [MemberInline, GuestInline]

    @admin.display(description="Board ID", ordering="code")
    def board_id(self, obj):
        return obj.display_code

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        # keep the owner in the member list with the owner role
        BoardMember.objects.filter(board=obj, role=BoardMember.ROLE_OWNER).exclude(user=obj.owner).update(
            role=BoardMember.ROLE_MEMBER
        )
        BoardMember.objects.update_or_create(board=obj, user=obj.owner, defaults={"role": BoardMember.ROLE_OWNER})


class PollVoteInline(TabularInline):
    model = PollVote
    extra = 0
    fields = ("voter_name", "voter", "choices", "created_at")
    readonly_fields = fields


@admin.register(BoardElement)
class BoardElementAdmin(ModelAdmin):
    icon = "draw"
    list_display = ("eid", "kind", "board", "author_name", "deleted", "rev", "updated_at")
    list_filter = ("kind", "deleted", "board")
    list_filter_submit = True
    search_fields = ("eid", "author_name", "board__name")
    readonly_fields = ("rev", "created_at", "updated_at", "created_by", "created_by_guest")
    inlines = [PollVoteInline]
