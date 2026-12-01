"""
Reusable DRF permission classes shared by all domain apps.

Object-level permissions only run on detail routes (retrieve/update/destroy).
List endpoints must ALSO scope their querysets — see apps.core.mixins.OwnerScopedQuerysetMixin.

Ownership contract
------------------
A model is "owned" when it exposes the owning user via the attribute named by
the view's ``owner_field`` (default: ``"user"``). Dotted paths are supported
for child objects, e.g. ``owner_field = "application.user"`` for an Interview.

Reviewable-resume contract (implemented by the Resume model in the resumes app)
--------------------------------------------------------------------------------
- ``is_shared_for_review``  bool — owner opened it to any reviewer
- ``assigned_reviewers``    M2M to User — reviewers explicitly assigned
"""
from operator import attrgetter

from rest_framework.permissions import SAFE_METHODS, BasePermission


def get_owner(obj, view):
    owner_field = getattr(view, "owner_field", "user")
    return attrgetter(owner_field)(obj)


def is_admin(user) -> bool:
    return bool(user and user.is_authenticated and user.is_admin_role)


def is_reviewer(user) -> bool:
    return bool(user and user.is_authenticated and user.is_reviewer)


def reviewer_has_access(resume, user) -> bool:
    """True if ``user`` is a reviewer and the resume is shared with or assigned to them."""
    if not is_reviewer(user):
        return False
    if getattr(resume, "is_shared_for_review", False):
        return True
    assigned = getattr(resume, "assigned_reviewers", None)
    return bool(assigned is not None and assigned.filter(pk=user.pk).exists())


class IsAdminRole(BasePermission):
    """Only users with the ADMIN role (or Django superusers)."""

    message = "Admin role required."

    def has_permission(self, request, view):
        return is_admin(request.user)


class IsReviewerOrAdmin(BasePermission):
    message = "Reviewer or admin role required."

    def has_permission(self, request, view):
        return is_admin(request.user) or is_reviewer(request.user)


class IsOwnerOrAdmin(BasePermission):
    """
    Owners have full access to their own objects; admins have full access to all.
    Everyone else is denied (and, with a scoped queryset, never sees the object).
    """

    message = "You do not have access to this object."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if is_admin(request.user):
            return True
        return get_owner(obj, view) == request.user


class CanInspectResume(BasePermission):
    """
    Owner / admin: full access.
    Reviewer: read-only access to resumes shared with or assigned to them.
    """

    message = "This resume has not been shared with you."

    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        user = request.user
        if is_admin(user) or get_owner(obj, view) == user:
            return True
        return request.method in SAFE_METHODS and reviewer_has_access(obj, user)


class CanRateResume(BasePermission):
    """
    Who may submit a human rating/feedback for a resume:
      - admins, always;
      - reviewers, when the resume is shared with or assigned to them.
    Owners cannot rate their own resume (they can still request automated scoring,
    which is a separate action).
    """

    message = "You are not allowed to rate this resume."

    def has_permission(self, request, view):
        return is_admin(request.user) or is_reviewer(request.user)

    def has_object_permission(self, request, view, obj):
        user = request.user
        if is_admin(user):
            return True
        if get_owner(obj, view) == user:
            return False
        return reviewer_has_access(obj, user)
