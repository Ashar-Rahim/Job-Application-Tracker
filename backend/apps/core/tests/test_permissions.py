from types import SimpleNamespace

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory

from apps.core.permissions import CanInspectResume, CanRateResume, IsOwnerOrAdmin

User = get_user_model()
factory = APIRequestFactory()


class FakeReviewers:
    """Mimics a related manager: .filter(pk=...).exists()."""

    def __init__(self, users):
        self._pks = {u.pk for u in users}

    def filter(self, pk):
        return SimpleNamespace(exists=lambda: pk in self._pks)


def resume(owner, shared=False, assigned=()):
    return SimpleNamespace(user=owner, is_shared_for_review=shared, assigned_reviewers=FakeReviewers(assigned))


class PermissionTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        mk = User.objects.create_user
        cls.owner = mk("owner@x.io", "pw")
        cls.other = mk("other@x.io", "pw")
        cls.reviewer = mk("rev@x.io", "pw", role=User.Role.REVIEWER)
        cls.admin = mk("admin@x.io", "pw", role=User.Role.ADMIN)
        cls.view = SimpleNamespace(owner_field="user")

    def check(self, perm, user, obj, method="get"):
        request = getattr(factory, method)("/")
        request.user = user
        return perm.has_permission(request, self.view) and perm.has_object_permission(request, self.view, obj)

    # IsOwnerOrAdmin
    def test_owner_or_admin(self):
        obj = SimpleNamespace(user=self.owner)
        p = IsOwnerOrAdmin()
        self.assertTrue(self.check(p, self.owner, obj, "delete"))
        self.assertTrue(self.check(p, self.admin, obj, "delete"))
        self.assertFalse(self.check(p, self.other, obj))
        self.assertFalse(self.check(p, self.reviewer, obj))

    def test_owner_field_dotted_path(self):
        interview = SimpleNamespace(application=SimpleNamespace(user=self.owner))
        view = SimpleNamespace(owner_field="application.user")
        request = factory.get("/")
        request.user = self.owner
        self.assertTrue(IsOwnerOrAdmin().has_object_permission(request, view, interview))
        request.user = self.other
        self.assertFalse(IsOwnerOrAdmin().has_object_permission(request, view, interview))

    # CanInspectResume
    def test_reviewer_reads_shared_but_cannot_edit(self):
        r = resume(self.owner, shared=True)
        p = CanInspectResume()
        self.assertTrue(self.check(p, self.reviewer, r, "get"))
        self.assertFalse(self.check(p, self.reviewer, r, "patch"))

    def test_reviewer_cannot_read_private(self):
        self.assertFalse(self.check(CanInspectResume(), self.reviewer, resume(self.owner)))

    def test_plain_user_cannot_read_shared(self):
        self.assertFalse(self.check(CanInspectResume(), self.other, resume(self.owner, shared=True)))

    # CanRateResume
    def test_rate_rules(self):
        p = CanRateResume()
        self.assertTrue(self.check(p, self.reviewer, resume(self.owner, shared=True), "post"))
        self.assertTrue(self.check(p, self.reviewer, resume(self.owner, assigned=[self.reviewer]), "post"))
        self.assertFalse(self.check(p, self.reviewer, resume(self.owner), "post"))
        self.assertTrue(self.check(p, self.admin, resume(self.owner), "post"))
        self.assertFalse(self.check(p, self.owner, resume(self.owner, shared=True), "post"))
        self.assertFalse(self.check(p, self.other, resume(self.owner, shared=True), "post"))

    def test_reviewer_cannot_rate_own_resume(self):
        self.assertFalse(self.check(CanRateResume(), self.reviewer, resume(self.reviewer, shared=True), "post"))
