import django_filters as filters

from .models import Resume


class ResumeFilter(filters.FilterSet):
    """?template_key=ATS_CLEAN  ?min_score=70  ?is_shared_for_review=true  ?mine=true (reviewers/admins)"""

    template_key = filters.MultipleChoiceFilter(choices=Resume.Template.choices)
    min_score = filters.NumberFilter(field_name="overall_score", lookup_expr="gte")
    max_score = filters.NumberFilter(field_name="overall_score", lookup_expr="lte")
    mine = filters.BooleanFilter(method="filter_mine")

    class Meta:
        model = Resume
        fields = ("template_key", "is_shared_for_review")

    def filter_mine(self, queryset, name, value):
        user = self.request.user
        return queryset.filter(user=user) if value else queryset.exclude(user=user)
