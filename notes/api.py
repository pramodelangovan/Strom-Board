"""Mounted automatically at /api/notes/ (because this module defines `router`).

crud_router gives list/create/get/put/patch/delete, checking the Django model
permissions (notes.view_note, notes.add_note, ...) that you grant via groups.
No admin.py is needed either: APIBase auto-registers the model in the (Unfold) admin.
For a custom admin, subclass unfold.admin.ModelAdmin, not django's.
"""

from apibase.api.crud import crud_router

from .models import Note

router = crud_router(
    Note,
    search_fields=["title", "body"],
    filter_fields=["is_pinned", "owner_id"],
    ordering=["-is_pinned", "-created_at"],
)

# Add custom endpoints to the same router:
# @router.get("/note/pinned/count")
# def pinned_count(request):
#     return {"count": Note.objects.filter(is_pinned=True).count()}
