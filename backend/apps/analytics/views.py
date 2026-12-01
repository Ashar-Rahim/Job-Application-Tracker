from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import is_admin

from .serializers import SummaryQuerySerializer
from .services import Params, build_summary


class SummaryView(APIView):
    """
    GET /api/analytics/summary/?from=2026-01-01&to=2026-06-30&interval=week

    Returns: range, totals, status_breakdown, conversion, timeline_series, resumes.
    Always scoped to the caller; admins may pass ?user=<id>.
    """

    def get(self, request):
        q = SummaryQuerySerializer(data=request.query_params)
        q.is_valid(raise_exception=True)
        data = q.validated_data

        target = data.get("user") or request.user
        if target != request.user and not is_admin(request.user):
            raise PermissionDenied("Only admins can view another user's analytics.")

        params = Params(data.get("date_from"), data.get("date_to"), data["interval"])
        return Response(build_summary(target, params))
