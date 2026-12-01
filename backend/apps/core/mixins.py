from .permissions import is_admin


class OwnerScopedQuerysetMixin:
    """
    Tenant isolation for list + detail endpoints.

    - Normal users only ever see rows they own (``owner_field``, default ``user``).
    - Admins see everything.
    - On create, the owner is set from the request — never trusted from the payload.

    Pair with IsOwnerOrAdmin. Because foreign rows are filtered out of the queryset,
    other users' objects return 404 rather than 403 (no existence leak).
    """

    owner_field = "user"

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if is_admin(user):
            return qs
        lookup = self.owner_field.replace(".", "__")
        return qs.filter(**{lookup: user})

    def perform_create(self, serializer):
        if "." in self.owner_field:
            # Child objects (e.g. Interview -> application.user) validate ownership
            # of the parent in their serializer instead.
            serializer.save()
        else:
            serializer.save(**{self.owner_field: self.request.user})
