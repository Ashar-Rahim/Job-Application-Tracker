from django.contrib.auth import get_user_model
from rest_framework import serializers

from .services import MAX_BUCKETS, Params, iter_periods, timeline_window

User = get_user_model()


class SummaryQuerySerializer(serializers.Serializer):
    """
    Query params for GET /api/analytics/summary/
      from, to   ISO dates (inclusive), filter on applied_date. Both optional.
      interval   month (default) | week — timeline bucket size
      user       admin only: analyse another user's data
    """

    # `from` is a Python keyword, so map it via source-less field names in to_internal_value.
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)
    interval = serializers.ChoiceField(choices=["month", "week"], default="month")
    user = serializers.PrimaryKeyRelatedField(queryset=User.objects.all(), required=False)

    def to_internal_value(self, data):
        data = data.copy() if hasattr(data, "copy") else dict(data)
        for public, internal in (("from", "date_from"), ("to", "date_to")):
            if public in data:
                data[internal] = data.pop(public)[0] if hasattr(data, "getlist") else data.pop(public)
        return super().to_internal_value(data)

    def validate(self, attrs):
        start, end = attrs.get("date_from"), attrs.get("date_to")
        if start and end and start > end:
            raise serializers.ValidationError({"from": "`from` must be on or before `to`."})
        params = Params(start, end, attrs["interval"])
        w_start, w_end = timeline_window(params)
        if w_start <= w_end and sum(1 for _ in iter_periods(w_start, w_end, params.interval)) > MAX_BUCKETS:
            raise serializers.ValidationError(
                {"interval": f"Range too large: at most {MAX_BUCKETS} {params.interval}s per timeline."}
            )
        return attrs
