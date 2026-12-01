from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework.test import APITestCase

User = get_user_model()
LIST = reverse("accounts:user-list")


def detail(pk):
    return reverse("accounts:user-detail", args=[pk])


class AdminUserTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = User.objects.create_user("admin@x.io", "pw", role=User.Role.ADMIN)
        cls.rev = User.objects.create_user("rev@x.io", "pw", role=User.Role.REVIEWER)
        cls.user = User.objects.create_user("user@x.io", "pw", first_name="Uma")

    def test_only_admins(self):
        for who in (self.user, self.rev):
            self.client.force_authenticate(who)
            self.assertEqual(self.client.get(LIST).status_code, 403)
            self.assertEqual(self.client.patch(detail(self.user.pk), {"role": "ADMIN"}).status_code, 403)

    def test_list_search_filter(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.get(LIST).data["count"], 3)
        self.assertEqual(self.client.get(LIST, {"role": "REVIEWER"}).data["count"], 1)
        self.assertEqual(self.client.get(LIST, {"search": "uma"}).data["results"][0]["email"], "user@x.io")

    def test_promote_and_deactivate(self):
        self.client.force_authenticate(self.admin)
        res = self.client.patch(detail(self.user.pk), {"role": "REVIEWER", "is_active": False}, format="json")
        self.assertEqual(res.status_code, 200, res.data)
        self.user.refresh_from_db()
        self.assertEqual((self.user.role, self.user.is_active), ("REVIEWER", False))

    def test_profile_fields_read_only(self):
        self.client.force_authenticate(self.admin)
        self.client.patch(detail(self.user.pk), {"email": "hacked@x.io", "first_name": "X"}, format="json")
        self.user.refresh_from_db()
        self.assertEqual((self.user.email, self.user.first_name), ("user@x.io", "Uma"))

    def test_admin_cannot_lock_themselves_out(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(detail(self.admin.pk), {"role": "USER"}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(detail(self.admin.pk), {"is_active": False}, format="json").status_code, 400)

    def test_invalid_role(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.patch(detail(self.user.pk), {"role": "GOD"}, format="json").status_code, 400)

    def test_no_create_or_delete(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post(LIST, {"email": "n@x.io"}).status_code, 405)
        self.assertEqual(self.client.delete(detail(self.user.pk)).status_code, 405)
